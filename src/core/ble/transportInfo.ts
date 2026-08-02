/**
 * 传输层的人话描述。集中在一处，避免各页面各写一套 'ble' / 'mock' 判断。
 */
import type { TransportKind } from './types'

export interface TransportInfo {
  /** 调试页显示的技术名 */
  tech: string
  /** 给普通用户看的短标签 */
  label: string
  /** 一句话说明当前能做什么、不能做什么 */
  description: string
  /** 是否连的是真实硬件。false 时 UI 要显眼提示，别让人以为在跟真设备说话 */
  isReal: boolean
}

export const TRANSPORT_INFO: Record<TransportKind, TransportInfo> = {
  ble: {
    tech: 'react-native-ble-plx',
    label: '真实蓝牙',
    description: '手机直连设备 GATT，不经过服务器。支持后台保活与自动重连。',
    isReal: true,
  },
  web: {
    tech: 'Web Bluetooth API',
    label: '浏览器蓝牙',
    description:
      '通过浏览器连接设备。无法程序化扫描（由浏览器弹窗选设备）、看不到信号强度、刷新页面即断开。',
    isReal: true,
  },
  mock: {
    tech: 'MOCK',
    label: '模拟模式',
    description: '当前环境没有可用蓝牙，设备与回包全部是假的。真机 dev build 才会走真实 BLE。',
    isReal: false,
  },
}

export function transportInfo(kind: TransportKind): TransportInfo {
  return TRANSPORT_INFO[kind]
}
