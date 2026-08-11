/**
 * 传输层选择 · iOS / Android。
 *
 * 这个文件存在的唯一目的，是把 `react-native-ble-plx` 的 import 隔离在原生平台。
 * 它是原生模块，一旦被打进 web bundle 会直接炸。Metro 会为 web 平台
 * 优先解析同名的 .web.ts，所以浏览器根本不会加载到这个文件。
 *
 * ⚠️ 不要在 index.ts 里直接 import bleTransport，那样 web 就隔离不掉了。
 */
import Constants, { ExecutionEnvironment } from 'expo-constants'
import * as Device from 'expo-device'

import { BleDeviceTransport } from './bleTransport'
import { MockDeviceTransport } from './mockTransport'
import type { DeviceTransport } from './types'

function needsMock(): boolean {
  // Expo Go 没有 ble-plx 的原生模块，硬调会崩
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return true
  // 模拟器没有蓝牙硬件
  return !Device.isDevice
}

export function createTransport(forceMock: boolean): DeviceTransport {
  if (forceMock || needsMock()) return new MockDeviceTransport()

  // 原生模块可能因为没出 dev build、链接失败等原因构造不出来。
  // 这时回落到 Mock，让 App 其余部分照常可用，而不是整个崩掉。
  try {
    return new BleDeviceTransport()
  } catch (error) {
    console.warn('[ble] BleManager 创建失败，回落到模拟模式', error)
    return new MockDeviceTransport()
  }
}
