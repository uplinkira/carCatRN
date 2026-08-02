/**
 * ⭐ BLE 协议唯一真源。
 *
 * 固件改协议时，App 侧只改这一个文件。UUID、指令码、报文格式、base64 转换
 * 都在这里，其他任何文件都不许出现裸 UUID 或裸指令字符串。
 *
 * 协议详情见 docs/plan/ble_protocol.md（发给固件同事的那份）。
 */
import base64 from 'react-native-base64'

import type { SprayCommandCode } from '@/models'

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

/** 兼容常见 BLE 透传模块（HM-10 等） */
export const LEGACY = {
  SERVICE: '0000ffe0-0000-1000-8000-00805f9b34fb',
  /** 读写通知都在同一个特征上 */
  DATA: '0000ffe1-0000-1000-8000-00805f9b34fb',
} as const

/** 扫描时用的 service 过滤列表 */
export const SCAN_SERVICE_UUIDS: string[] = [NUS.SERVICE, LEGACY.SERVICE]

/** 广播名前缀，二次过滤用（有些透传模块不带 service UUID） */
export const DEVICE_NAME_PREFIX = 'HaQimi'

// ─────────────────────────────────────────────
// 指令码
// ─────────────────────────────────────────────

/** 固件当前实现的 4 路泵。扩展到 8 路时这里和 models/sprayCommand.ts 一起改。 */
export const SPRAY_CODES = ['2', '5', '6', '7'] as const satisfies readonly SprayCommandCode[]

// ─────────────────────────────────────────────
// 回包解析
// ─────────────────────────────────────────────

export type DeviceMessage =
  /** 连接后设备主动上报，表示指令通道就绪 */
  | { kind: 'ready'; raw: string }
  /** 指令执行成功 */
  | { kind: 'ack'; code: string; raw: string }
  /** 设备忙，指令被丢弃 */
  | { kind: 'ignored'; code: string; raw: string }
  /** 其他任意文本，原样显示在状态栏 */
  | { kind: 'text'; text: string; raw: string }

const ACK_PREFIX = 'OK command '
const IGNORED_PREFIX = 'IGNORED command '

/**
 * 解析设备回包。对应 Swift 版 AppState.handleDeviceMessage。
 * 永远不抛异常——设备发什么都不该让 App 崩。
 */
export function parseDeviceMessage(raw: string): DeviceMessage | null {
  const trimmed = raw.trim()
  if (trimmed.length === 0) return null

  if (trimmed.toLowerCase().includes('ready')) {
    return { kind: 'ready', raw: trimmed }
  }
  if (trimmed.startsWith(ACK_PREFIX)) {
    return { kind: 'ack', code: trimmed.slice(ACK_PREFIX.length).trim(), raw: trimmed }
  }
  if (trimmed.startsWith(IGNORED_PREFIX)) {
    return { kind: 'ignored', code: trimmed.slice(IGNORED_PREFIX.length).trim(), raw: trimmed }
  }
  return { kind: 'text', text: trimmed, raw: trimmed }
}

/** 把解析结果翻成给用户看的人话 */
export function describeDeviceMessage(msg: DeviceMessage): string {
  switch (msg.kind) {
    case 'ready':
      return '设备已就绪，可直接发送喷香指令'
    case 'ack':
      return `设备已执行喷香指令 ${msg.code}`
    case 'ignored':
      return `设备忙碌中，指令 ${msg.code} 被忽略`
    case 'text':
      return msg.text
  }
}

// ─────────────────────────────────────────────
// base64 编解码
// ─────────────────────────────────────────────
//
// react-native-ble-plx 的读写 API 收发的都是 base64 字符串，不是 Buffer 也不是
// Uint8Array。转换只允许在这里做，散到各处必然出错。

export function encodeCommand(code: string): string {
  return base64.encode(code)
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

/** 调试用：把明文显示成 '48 51 0A' 这样的十六进制 */
export function toHexFromText(text: string): string {
  return Array.from(text)
    .map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase())
    .join(' ')
}

/** 调试用：把 base64 payload 显示成十六进制 */
export function toHex(value: string | null | undefined): string {
  return toHexFromText(decodePayload(value))
}

// ─────────────────────────────────────────────
// MTU
// ─────────────────────────────────────────────

/**
 * BLE 默认 ATT MTU 是 23 字节，减去 3 字节包头 = 20 字节有效载荷。
 * 当前指令都是单字符，够用。P5 上报 JSON 状态时必须实现分包，
 * 否则超过 20 字节会被静默截断——不会报错，只会丢数据。
 */
export const DEFAULT_PAYLOAD_LIMIT = 20

/** 协商后的目标 MTU。Android 上可请求，iOS 由系统自动协商。 */
export const PREFERRED_MTU = 185

export function willTruncate(payload: string, limit = DEFAULT_PAYLOAD_LIMIT): boolean {
  // 中文字符 UTF-8 占 3 字节，不能用 .length 判断
  return new TextEncoder().encode(payload).length > limit
}
