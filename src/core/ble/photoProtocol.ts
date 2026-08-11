/**
 * ⭐ BLE 图片传输协议 · 唯一真源
 *
 * 规范见仓库根目录的 ble_photo_protocol.md。这是 protocol.ts（v2 控制协议）的扩展：
 * **控制走文本通道，图片数据走独立的二进制特征。**
 *
 * 为什么必须分开：v2 是 `\n` 分隔的行协议，收到的字节要过 LineBuffer 切分。
 * 而 JPEG 里必然出现 0x0A，塞进文本通道会被当成换行符切碎，图片必然损坏。
 */
import { toByteArray } from 'base64-js'

/** 图片数据特征。二进制，Notify。 */
export const IMG_CHARACTERISTIC = '6e400004-b5a3-f393-e0a9-e50e24dcca9e'

/** 每块前面 2 字节的小端序号 */
const SEQ_HEADER_BYTES = 2

/** 分辨率预设。固件在 READY 里声明支持哪些。 */
export const PHOTO_PRESETS = ['THUMB', 'VGA', 'XGA', 'FULL'] as const
export type PhotoPreset = (typeof PHOTO_PRESETS)[number]

export const PRESET_LABEL: Record<PhotoPreset, string> = {
  THUMB: '缩略图 160×120',
  VGA: '标清 640×480',
  XGA: '高清 1024×768',
  FULL: '原图 1600×1200',
}

// ─────────────────────────────────────────────
// 超时（对应规范 §6.3）
// ─────────────────────────────────────────────

/** 发出 PHOTO 后等 IMG BEGIN */
export const PHOTO_BEGIN_TIMEOUT_MS = 5_000
/** 传输中多久没收到新块就去补漏 */
export const CHUNK_IDLE_TIMEOUT_MS = 2_000
/** 补漏最多几轮，超了就放弃 */
export const MAX_RESEND_ROUNDS = 3
/** 一次 RESEND 最多请求多少个块，避免报文超长 */
export const MAX_RESEND_PER_REQUEST = 32

// ─────────────────────────────────────────────
// 控制指令（App → 设备，走文本通道）
// ─────────────────────────────────────────────

export function buildPhoto(preset: PhotoPreset): string {
  return `PHOTO ${preset}\n`
}

export function buildImgAck(id: number, part: number): string {
  return `IMG ACK ${id} ${part}\n`
}

export function buildImgResend(id: number, part: number, seqs: number[]): string {
  return `IMG RESEND ${id} ${part} ${seqs.slice(0, MAX_RESEND_PER_REQUEST).join(',')}\n`
}

export function buildImgAbort(id: number): string {
  return `IMG ABORT ${id}\n`
}

// ─────────────────────────────────────────────
// 控制回包（设备 → App，走文本通道）
// ─────────────────────────────────────────────

export type PhotoMessage =
  | {
      kind: 'imgBegin'
      id: number
      part: number
      bytes: number
      chunks: number
      /** '1024x768'，固件没给就是空串 */
      dimensions: string
    }
  | { kind: 'imgEnd'; id: number; part: number; crc32: string }
  | { kind: 'imgError'; id: number; code: string }

const IMG_ERROR_TEXT: Record<string, string> = {
  CAM: '摄像头故障',
  MEM: '设备内存不足',
  BUSY: '设备正在传输其他图片',
}

export function describeImgError(code: string): string {
  return IMG_ERROR_TEXT[code] ?? `设备报错：${code}`
}

function toInt(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

/**
 * 尝试把一行文本解析成图片控制消息。
 * 不是图片相关的行返回 null，交给 protocol.ts 的 parseLine 处理。
 */
export function parsePhotoLine(line: string): PhotoMessage | null {
  const parts = line.trim().split(/\s+/)
  if ((parts[0] ?? '').toUpperCase() !== 'IMG') return null

  const verb = (parts[1] ?? '').toUpperCase()

  if (verb === 'BEGIN') {
    const chunks = toInt(parts[5], 0)
    const bytes = toInt(parts[4], 0)
    // 块数或字节数为 0 说明固件填错了，没法预分配缓冲区，直接判为无效
    if (bytes <= 0 || chunks <= 0) return null
    return {
      kind: 'imgBegin',
      id: toInt(parts[2], 0),
      part: toInt(parts[3], 1),
      bytes,
      chunks,
      dimensions: parts[6] ?? '',
    }
  }

  if (verb === 'END') {
    return {
      kind: 'imgEnd',
      id: toInt(parts[2], 0),
      part: toInt(parts[3], 1),
      crc32: (parts[4] ?? '').toLowerCase(),
    }
  }

  if (verb === 'ERR' || verb === 'ERROR') {
    return { kind: 'imgError', id: toInt(parts[2], 0), code: (parts[3] ?? 'UNKNOWN').toUpperCase() }
  }

  return null
}

// ─────────────────────────────────────────────
// 二进制块
// ─────────────────────────────────────────────

export interface ImgChunk {
  seq: number
  payload: Uint8Array
}

/**
 * 解析 IMG 特征收到的一个通知。
 *
 * ⚠️ 这里必须用 base64-js 的 toByteArray，**不能用 react-native-base64 的 decode**。
 *    后者返回 JS 字符串，>127 的字节会被字符编码搞坏，JPEG 必花。
 */
export function parseImgChunk(base64Value: string | null | undefined): ImgChunk | null {
  if (!base64Value) return null

  let bytes: Uint8Array
  try {
    bytes = toByteArray(base64Value)
  } catch {
    return null
  }

  if (bytes.length <= SEQ_HEADER_BYTES) return null

  // 小端 uint16
  const seq = (bytes[0] ?? 0) | ((bytes[1] ?? 0) << 8)
  return { seq, payload: bytes.subarray(SEQ_HEADER_BYTES) }
}

// ─────────────────────────────────────────────
// CRC32（IEEE 802.3，多项式 0xEDB88320）
// ─────────────────────────────────────────────

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

/** 返回 8 位小写十六进制，与固件约定一致 */
export function crc32(bytes: Uint8Array): string {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    const index = (crc ^ (bytes[i] ?? 0)) & 0xff
    crc = (crc >>> 8) ^ (CRC_TABLE[index] ?? 0)
  }
  crc = (crc ^ 0xffffffff) >>> 0
  return crc.toString(16).padStart(8, '0')
}
