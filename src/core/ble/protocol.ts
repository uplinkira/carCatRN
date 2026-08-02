/**
 * ⭐ BLE 协议唯一真源 · v2
 *
 * 规范见 docs/plan/ble_protocol.md。固件改协议时，App 侧只改这一个文件。
 * 其他任何文件都不许出现裸 UUID、裸指令字符串或裸槽位号。
 *
 * v2 相对 v1 的变化（v1 是照旧 SwiftUI 原型猜的，已作废）：
 * - 4 路泵 → **3 个雾化器**，槽位 1/2/3
 * - 单字符指令 → `SPRAY <slot>` 行协议
 * - 新增固定 10 秒时长概念，ACK 回报实际时长
 * - **每条消息必须以 \n 结尾**，收发都按行切分
 */
import base64 from 'react-native-base64'

// ─────────────────────────────────────────────
// UUID
// ─────────────────────────────────────────────

/**
 * Nordic UART Service (NUS)。ESP32 侧 NimBLE / Arduino BLE 都有现成实现。
 *
 * ⚠️ 固件必须把 SERVICE_UUID 放在**主广播包 (AdvData)** 里，不能只放 scan response。
 *    iOS 按 service UUID 过滤扫描，不在主包里就永远扫不到设备。
 */
export const NUS = {
  SERVICE: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  /** 手机 → 设备（写） */
  RX: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
  /** 设备 → 手机（通知） */
  TX: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',
} as const

/** 兼容常见 BLE 透传模块（HM-10 等），读写通知都在同一个特征上 */
export const LEGACY = {
  SERVICE: '0000ffe0-0000-1000-8000-00805f9b34fb',
  DATA: '0000ffe1-0000-1000-8000-00805f9b34fb',
} as const

export const SCAN_SERVICE_UUIDS: string[] = [NUS.SERVICE, LEGACY.SERVICE]

/** 广播名前缀，给不带 service UUID 的透传模块做二次过滤 */
export const DEVICE_NAME_PREFIX = 'HaQimi'

// ─────────────────────────────────────────────
// 槽位与时长
// ─────────────────────────────────────────────

/** 硬件上的 3 个雾化器 */
export const SLOTS = ['1', '2', '3'] as const
export type Slot = (typeof SLOTS)[number]

export function isSlot(value: string): value is Slot {
  return (SLOTS as readonly string[]).includes(value)
}

/**
 * 固件侧固定的单次喷香时长。
 * 仅作为收不到 ACK 时的兜底默认值——**真实时长以 ACK 回报的为准**。
 */
export const DEFAULT_SPRAY_MS = 10_000

/** 发出 SPRAY 后等 ACK 的超时。超了就认为设备没响应。 */
export const ACK_TIMEOUT_MS = 2_000

/** DONE 的兜底宽限：ACK 时长 + 这个值仍没收到 DONE，就本地解锁按钮 */
export const DONE_GRACE_MS = 3_000

// ─────────────────────────────────────────────
// 指令构造（App → 设备）
// ─────────────────────────────────────────────

const EOL = '\n'

export function buildSpray(slot: Slot): string {
  return `SPRAY ${slot}${EOL}`
}

export function buildStop(): string {
  return `STOP${EOL}`
}

export function buildStatus(): string {
  return `STATUS${EOL}`
}

export function buildPing(): string {
  return `PING${EOL}`
}

/** 调试页手动发任意指令用；自动补换行符 */
export function buildRaw(line: string): string {
  return line.endsWith(EOL) ? line : line + EOL
}

// ─────────────────────────────────────────────
// 回包解析（设备 → App）
// ─────────────────────────────────────────────

export type DeviceMessage =
  /** 连接后设备主动上报，指令通道就绪 */
  | { kind: 'ready'; firmware: string; slots: number; raw: string }
  /** 已接受指令，开始喷香 */
  | { kind: 'ack'; slot: Slot; durationMs: number; raw: string }
  /** 本次喷香结束 */
  | { kind: 'done'; slot: Slot; raw: string }
  /** 设备忙，指令被拒 */
  | { kind: 'busy'; remainMs: number; raw: string }
  /** 出错 */
  | { kind: 'error'; code: string; raw: string }
  /** 状态查询回应 */
  | { kind: 'status'; spraying: boolean; slot: Slot | null; remainMs: number; raw: string }
  | { kind: 'pong'; raw: string }
  /** 其他任意文本，原样显示 */
  | { kind: 'text'; text: string; raw: string }

function toInt(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

/**
 * 解析单行回包。**永远不抛异常**——设备发什么都不该让 App 崩。
 * 认不出来的一律降级成 text 原样显示。
 */
export function parseLine(line: string): DeviceMessage | null {
  const raw = line.trim()
  if (raw.length === 0) return null

  const parts = raw.split(/\s+/)
  const keyword = parts[0]?.toUpperCase() ?? ''
  const a = parts[1]
  const b = parts[2]

  switch (keyword) {
    case 'READY':
      return { kind: 'ready', firmware: a ?? '未知', slots: toInt(b, SLOTS.length), raw }

    case 'ACK':
      if (a && isSlot(a)) {
        return { kind: 'ack', slot: a, durationMs: toInt(b, DEFAULT_SPRAY_MS), raw }
      }
      break

    case 'DONE':
      if (a && isSlot(a)) return { kind: 'done', slot: a, raw }
      break

    case 'BUSY':
      return { kind: 'busy', remainMs: toInt(a, 0), raw }

    case 'ERR':
    case 'ERROR':
      return { kind: 'error', code: (a ?? 'UNKNOWN').toUpperCase(), raw }

    case 'STATUS':
      return {
        kind: 'status',
        spraying: (a ?? '').toUpperCase() === 'SPRAYING',
        slot: b && isSlot(b) ? b : null,
        remainMs: toInt(parts[3], 0),
        raw,
      }

    case 'PONG':
      return { kind: 'pong', raw }

    default:
      break
  }

  return { kind: 'text', text: raw, raw }
}

const ERROR_TEXT: Record<string, string> = {
  SLOT: '无效的雾化器编号',
  EMPTY: '该香水已用完，请更换',
  HW: '设备硬件异常',
}

/** 把解析结果翻成给用户看的人话 */
export function describeDeviceMessage(msg: DeviceMessage): string {
  switch (msg.kind) {
    case 'ready':
      return `设备已就绪（固件 ${msg.firmware}，${msg.slots} 个雾化器）`
    case 'ack':
      return `开始喷香，约 ${Math.round(msg.durationMs / 1000)} 秒`
    case 'done':
      return '喷香完成'
    case 'busy':
      return msg.remainMs > 0
        ? `设备忙碌中，还剩 ${Math.ceil(msg.remainMs / 1000)} 秒`
        : '设备忙碌中，请稍候'
    case 'error':
      return ERROR_TEXT[msg.code] ?? `设备报错：${msg.code}`
    case 'status':
      return msg.spraying
        ? `正在喷 ${msg.slot ?? '?'} 号，剩余 ${Math.ceil(msg.remainMs / 1000)} 秒`
        : '设备空闲'
    case 'pong':
      return '设备心跳正常'
    case 'text':
      return msg.text
  }
}

// ─────────────────────────────────────────────
// 分包重组
// ─────────────────────────────────────────────

/** 单行上限，防止固件不发换行符时无限累积 */
const MAX_LINE_LENGTH = 512

/**
 * BLE 通知不保证「一条消息一个包」——两条消息可能粘在一起，
 * 一条消息也可能被拆成两个通知。这个缓冲区按 \n 切分还原成完整的行。
 *
 * 每条连接一个实例，断开时 reset()。
 */
export class LineBuffer {
  private buffer = ''

  /** 喂入一个通知的内容，返回其中完整的行（可能 0 条，也可能多条） */
  push(chunk: string): string[] {
    if (chunk.length === 0) return []
    this.buffer += chunk

    const lines: string[] = []
    let index = this.buffer.indexOf('\n')
    while (index >= 0) {
      const line = this.buffer.slice(0, index).replace(/\r$/, '')
      if (line.length > 0) lines.push(line)
      this.buffer = this.buffer.slice(index + 1)
      index = this.buffer.indexOf('\n')
    }

    // 固件忘了发换行符时，别让缓冲区无限涨。
    // 超长就当成一整行吐出去，至少能在调试页看到内容。
    if (this.buffer.length > MAX_LINE_LENGTH) {
      lines.push(this.buffer)
      this.buffer = ''
    }

    return lines
  }

  reset(): void {
    this.buffer = ''
  }
}

// ─────────────────────────────────────────────
// base64 编解码
// ─────────────────────────────────────────────
//
// react-native-ble-plx 的读写 API 收发的都是 base64 字符串。
// 转换只允许在这里做，散到各处必然出错。

export function encodePayload(text: string): string {
  return base64.encode(text)
}

export function decodePayload(value: string | null | undefined): string {
  if (!value) return ''
  try {
    return base64.decode(value)
  } catch {
    // 设备发了非 UTF-8 字节时不要崩，返回空串让上层忽略
    return ''
  }
}

/** 调试用：把明文显示成 '53 50 52 41 59' 这样的十六进制 */
export function toHexFromText(text: string): string {
  return Array.from(text)
    .map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase())
    .join(' ')
}

export function toHex(value: string | null | undefined): string {
  return toHexFromText(decodePayload(value))
}

// ─────────────────────────────────────────────
// MTU
// ─────────────────────────────────────────────

/**
 * BLE 默认 ATT MTU 23 字节，减去 3 字节包头 = 20 字节有效载荷。
 * 本协议常用消息都在 20 字节内；超长的靠 LineBuffer 重组，不会丢。
 */
export const DEFAULT_PAYLOAD_LIMIT = 20

/** 协商目标 MTU。Android 可主动请求，iOS 由系统自动协商。 */
export const PREFERRED_MTU = 185

export function byteLength(text: string): number {
  let bytes = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4
  }
  return bytes
}

export function willTruncate(payload: string, limit = DEFAULT_PAYLOAD_LIMIT): boolean {
  return byteLength(payload) > limit
}
