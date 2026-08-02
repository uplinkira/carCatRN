/**
 * Mock 传输层：模拟一台行为正常的 HaQimi 设备。
 *
 * 用途有两个，都很重要：
 * 1. 模拟器上没有蓝牙，UI 开发不能因此停摆
 * 2. 演示现场硬件翻车时，一个开关切过来继续演
 *
 * 时序刻意做得和真机接近（扫描 1.2s 出结果、连接 900ms、指令 400ms 回 ack），
 * 太快会让 UI 的 loading 态测不出来。
 */
import type { SprayCommand } from '@/models'
import { Emitter } from '@/utils/emitter'
import { makeId } from '@/utils/id'

import { parseDeviceMessage, toHexFromText } from './protocol'
import type {
  BleLogEntry,
  ConnectionState,
  DeviceTransport,
  DiscoveredDevice,
  Unsubscribe,
} from './types'
import type { DeviceMessage } from './protocol'

const FAKE_DEVICES: DiscoveredDevice[] = [
  { id: 'mock-01', name: 'HaQimi-DEMO', rssi: -47, subtitle: 'RSSI -47 dBm · BLE UART（模拟）' },
  { id: 'mock-02', name: 'HaQimi-7F2A', rssi: -73, subtitle: 'RSSI -73 dBm · BLE UART（模拟）' },
]

export class MockDeviceTransport implements DeviceTransport {
  readonly kind = 'mock' as const

  private state: ConnectionState = {
    status: 'disconnected',
    summary: '未连接设备（模拟模式）',
    deviceId: null,
    deviceName: null,
  }

  private timers = new Set<ReturnType<typeof setTimeout>>()
  private busyUntil = 0

  private connectionEmitter = new Emitter<ConnectionState>()
  private devicesEmitter = new Emitter<DiscoveredDevice[]>()
  private messageEmitter = new Emitter<DeviceMessage>()
  private logEmitter = new Emitter<BleLogEntry>()

  getState(): ConnectionState {
    return this.state
  }

  private setState(patch: Partial<ConnectionState>): void {
    this.state = { ...this.state, ...patch }
    this.connectionEmitter.emit(this.state)
  }

  private log(direction: BleLogEntry['direction'], text: string): void {
    this.logEmitter.emit({
      id: makeId('log'),
      at: new Date().toISOString(),
      direction,
      text,
      hex: direction === 'system' ? '' : toHexFromText(text),
    })
  }

  private later(ms: number, run: () => void): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer)
      run()
    }, ms)
    this.timers.add(timer)
  }

  async startScan(): Promise<void> {
    this.devicesEmitter.emit([])
    this.setState({ status: 'scanning', summary: '正在搜索附近的 HaQimi 设备...（模拟）' })
    this.log('system', '开始扫描（模拟）')

    this.later(600, () => this.devicesEmitter.emit(FAKE_DEVICES.slice(0, 1)))
    this.later(1200, () => {
      this.devicesEmitter.emit(FAKE_DEVICES)
      this.setState({
        status: 'disconnected',
        summary: `搜索完成，找到 ${FAKE_DEVICES.length} 台设备`,
      })
    })
  }

  async stopScan(): Promise<void> {
    if (this.state.status === 'scanning') {
      this.setState({ status: 'disconnected', summary: '未连接设备（模拟模式）' })
    }
    this.log('system', '停止扫描（模拟）')
  }

  async connect(deviceId: string): Promise<void> {
    const target = FAKE_DEVICES.find((d) => d.id === deviceId) ?? FAKE_DEVICES[0]
    if (!target) return

    this.setState({
      status: 'connecting',
      summary: `正在连接 ${target.name}...`,
      deviceId: target.id,
      deviceName: target.name,
    })
    this.log('system', `连接 ${target.id}（模拟）`)

    this.later(900, () => {
      this.setState({ status: 'connected', summary: `${target.name} 已连接，正在准备指令通道...` })
      this.later(400, () => {
        this.emitFromDevice('ready')
        this.setState({ status: 'ready', summary: '设备在线，指令通道已就绪（模拟）' })
      })
    })
  }

  async disconnect(): Promise<void> {
    this.setState({
      status: 'disconnected',
      summary: '已断开连接（模拟）',
      deviceId: null,
      deviceName: null,
    })
    this.log('system', '断开连接（模拟）')
  }

  async send(command: SprayCommand): Promise<boolean> {
    if (this.state.status !== 'ready') {
      this.setState({ summary: '请先连接 HaQimi 设备' })
      return false
    }

    this.log('tx', command.code)

    // 模拟设备忙：8 秒喷香期间再点会被忽略，和真固件行为一致
    const now = Date.now()
    if (now < this.busyUntil) {
      this.later(300, () => this.emitFromDevice(`IGNORED command ${command.code}`))
      return true
    }
    this.busyUntil = now + 8_000

    this.later(400, () => this.emitFromDevice(`OK command ${command.code}`))
    return true
  }

  private emitFromDevice(raw: string): void {
    this.log('rx', raw)
    const message = parseDeviceMessage(raw)
    if (message) this.messageEmitter.emit(message)
  }

  onConnectionChange(listener: (state: ConnectionState) => void): Unsubscribe {
    return this.connectionEmitter.subscribe(listener)
  }

  onDevicesChange(listener: (devices: DiscoveredDevice[]) => void): Unsubscribe {
    return this.devicesEmitter.subscribe(listener)
  }

  onMessage(listener: (message: DeviceMessage) => void): Unsubscribe {
    return this.messageEmitter.subscribe(listener)
  }

  onLog(listener: (entry: BleLogEntry) => void): Unsubscribe {
    return this.logEmitter.subscribe(listener)
  }

  destroy(): void {
    for (const timer of this.timers) clearTimeout(timer)
    this.timers.clear()
    this.connectionEmitter.clear()
    this.devicesEmitter.clear()
    this.messageEmitter.clear()
    this.logEmitter.clear()
  }
}
