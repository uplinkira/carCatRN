/**
 * 传输层选择 · Web。
 *
 * 这里**绝对不能** import bleTransport —— 那会把 react-native-ble-plx
 * 这个原生模块拖进 web bundle，直接打包失败。
 *
 * 浏览器支持 Web Bluetooth 就用真的，不支持（Safari / iOS / http 页面）
 * 就退到 Mock，让 UI 至少能演示，并在界面上说清楚为什么。
 */
import { MockDeviceTransport } from './mockTransport'
import type { DeviceTransport } from './types'
import { WebDeviceTransport, isWebBluetoothAvailable } from './webTransport'

export function createTransport(forceMock: boolean): DeviceTransport {
  if (forceMock) return new MockDeviceTransport()
  if (isWebBluetoothAvailable()) return new WebDeviceTransport()
  return new MockDeviceTransport()
}
