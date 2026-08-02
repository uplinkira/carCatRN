/**
 * 传输层单例。
 *
 * 平台选择的实际逻辑在 platformTransport.ts / platformTransport.web.ts，
 * Metro 按平台二选一。这里只管单例和强制 Mock 开关。
 *
 * | 平台 | 实现 | 条件 |
 * |---|---|---|
 * | iOS / Android 真机 | BleDeviceTransport | 必须 dev build，Expo Go 不行 |
 * | iOS / Android 模拟器 | MockDeviceTransport | 无蓝牙硬件 |
 * | Chrome / Edge（桌面 + Android） | WebDeviceTransport | HTTPS + 用户手势 |
 * | Safari / iOS 上的浏览器 | MockDeviceTransport | Web Bluetooth 不可用 |
 * | 任意平台 + 强制开关 | MockDeviceTransport | 演示兜底 |
 */
import { createTransport } from './platformTransport'
import type { DeviceTransport } from './types'

export * from './types'
export {
  ACK_TIMEOUT_MS,
  DEFAULT_PAYLOAD_LIMIT,
  DEFAULT_SPRAY_MS,
  DEVICE_NAME_PREFIX,
  DONE_GRACE_MS,
  LEGACY,
  NUS,
  SLOTS,
  buildPing,
  buildStatus,
  buildStop,
  describeDeviceMessage,
  isSlot,
  parseLine,
  willTruncate,
} from './protocol'
export type { DeviceMessage, Slot } from './protocol'
export { ensureBlePermissions } from './permissions'
export { transportInfo, TRANSPORT_INFO } from './transportInfo'
export type { TransportInfo } from './transportInfo'

let instance: DeviceTransport | null = null

export function getTransport(): DeviceTransport {
  if (instance) return instance
  const forceMock = process.env.EXPO_PUBLIC_FORCE_MOCK_TRANSPORT === 'true'
  instance = createTransport(forceMock)
  return instance
}

/** 仅测试和热重载用 */
export function resetTransport(): void {
  instance?.destroy()
  instance = null
}
