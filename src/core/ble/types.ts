/**
 * 传输层抽象。
 *
 * 开发原则 §2.2：所有外部依赖藏在 interface 后面，Mock 与 Real 并存。
 * 硬件不在手边时 UI 开发不能停；演示翻车时能秒切 Mock 兜底。
 */
import type { SprayCommand } from '@/models'

import type { DeviceMessage } from './protocol'
import type { ImgChunk, PhotoMessage } from './photoProtocol'

/** 连接状态机。UI 只认这几个状态，不许自己拼状态。 */
export type ConnectionStatus =
  | 'unsupported' // 平台不支持 / 模拟器
  | 'unauthorized' // 权限被拒
  | 'poweredOff' // 蓝牙关闭
  | 'disconnected' // 就绪但未连接
  | 'scanning'
  | 'connecting'
  | 'connected' // 已连接，但特征还没发现完
  | 'ready' // 收到 'ready'，可以发指令
  | 'failed'

export interface ConnectionState {
  status: ConnectionStatus
  /** 给用户看的人话，任何状态变化都要有 */
  summary: string
  deviceId: string | null
  deviceName: string | null
}

/** 扫描到的设备 */
export interface DiscoveredDevice {
  id: string
  name: string
  /** 信号强度 dBm。**Web Bluetooth 拿不到，为 NaN**，UI 要判空 */
  rssi: number
  /** 'RSSI -62 dBm · BLE UART' */
  subtitle: string
}

/** 调试日志一条。BLE 调试页靠它排查问题，别省。 */
export interface BleLogEntry {
  id: string
  /** ISO 8601 */
  at: string
  direction: 'tx' | 'rx' | 'system'
  /** 人可读内容 */
  text: string
  /** 十六进制原始字节，system 类型为空 */
  hex: string
}

export type PhotoMessageListener = (message: PhotoMessage) => void
export type ImgChunkListener = (chunk: ImgChunk) => void
export type ConnectionListener = (state: ConnectionState) => void
export type DeviceListener = (devices: DiscoveredDevice[]) => void
export type MessageListener = (message: DeviceMessage) => void
export type LogListener = (entry: BleLogEntry) => void

/** 取消订阅 */
export type Unsubscribe = () => void

/** 传输层实现种类。UI 上要显示出来，否则演示时分不清连的是真设备还是假的。 */
export type TransportKind =
  | 'ble' // iOS / Android 原生（react-native-ble-plx）
  | 'web' // 浏览器（Web Bluetooth API）
  | 'mock' // 模拟器 / 无蓝牙环境 / 演示兜底

export interface DeviceTransport {
  readonly kind: TransportKind

  getState(): ConnectionState

  startScan(): Promise<void>
  stopScan(): Promise<void>
  connect(deviceId: string): Promise<void>
  disconnect(): Promise<void>

  /** 返回 true 表示指令已写出；false 表示未连接等前置条件不满足 */
  send(command: SprayCommand): Promise<boolean>

  /** 发原始行（调试页用），自动补换行符 */
  sendRaw(line: string): Promise<boolean>

  /** 图片控制消息（IMG BEGIN / END / ERR），走文本通道 */
  onPhotoMessage(listener: PhotoMessageListener): Unsubscribe
  /** 图片二进制块，走独立的 IMG 特征 */
  onImgChunk(listener: ImgChunkListener): Unsubscribe
  /** 设备是否提供了 IMG 特征。false 表示固件还没实现图片传输。 */
  supportsPhoto(): boolean

  onConnectionChange(listener: ConnectionListener): Unsubscribe
  onDevicesChange(listener: DeviceListener): Unsubscribe
  onMessage(listener: MessageListener): Unsubscribe
  onLog(listener: LogListener): Unsubscribe

  destroy(): void
}
