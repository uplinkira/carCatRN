/**
 * Mock 传输层：模拟一台按协议 v2 正常工作的 HaQimi 设备。
 *
 * 用途有两个，都很重要：
 * 1. 模拟器上没有蓝牙，UI 开发不能因此停摆
 * 2. 演示现场硬件翻车时，一个开关切过来继续演
 *
 * **它严格按 docs/plan/ble_protocol.md 行事**：回 READY / ACK / DONE / BUSY，
 * 喷香真的占用 10 秒。所以倒计时 UI、忙碌拒绝、按钮锁定这些都能在模拟器上测出来。
 */
import type { SprayCommand } from '@/models'
import { Emitter } from '@/utils/emitter'
import { makeId } from '@/utils/id'

import { DEFAULT_SPRAY_MS, isSlot, parseLine, toHexFromText, type Slot } from './protocol'
import type { DeviceMessage } from './protocol'
import type {
  BleLogEntry,
  ConnectionState,
  DeviceTransport,
  DiscoveredDevice,
  Unsubscribe,
} from './types'

const FAKE_DEVICES: DiscoveredDevice[] = [
  { id: 'mock-01', name: 'HaQimi-DEMO', rssi: -47, subtitle: 'RSSI -47 dBm · BLE UART（模拟）' },
  { id: 'mock-02', name: 'HaQimi-7F2A', rssi: -73, subtitle: 'RSSI -73 dBm · BLE UART（模拟）' },
]

const MOCK_FIRMWARE = '0.9.0-mock'

export class MockDeviceTransport implements DeviceTransport {
  readonly kind = 'mock' as const

  private state: ConnectionState = {
    status: 'disconnected',
    summary: '未连接设备（模拟模式）',
    deviceId: null,
    deviceName: null,
  }

  private timers = new Set<ReturnType<typeof setTimeout>>()
  /** 当前正在喷的槽位与结束时刻，用来模拟 BUSY */
  private sprayingSlot: Slot | null = null
  private sprayEndsAt = 0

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

  // ───────────────── 扫描与连接 ─────────────────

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
      // 真设备也是连上后主动发 READY
      this.later(400, () => {
        this.emitFromDevice(`READY ${MOCK_FIRMWARE} 3`)
        this.setState({ status: 'ready', summary: '设备在线，指令通道已就绪（模拟）' })
      })
    })
  }

  async disconnect(): Promise<void> {
    this.sprayingSlot = null
    this.sprayEndsAt = 0
    this.setState({
      status: 'disconnected',
      summary: '已断开连接（模拟）',
      deviceId: null,
      deviceName: null,
    })
    this.log('system', '断开连接（模拟）')
  }

  // ───────────────── 指令 ─────────────────

  async send(command: SprayCommand): Promise<boolean> {
    return this.sendRaw(`SPRAY ${command.slot}`)
  }

  async sendRaw(line: string): Promise<boolean> {
    if (this.state.status !== 'ready') {
      this.setState({ summary: '请先连接 HaQimi 设备' })
      return false
    }

    const text = line.trim()
    this.log('tx', text)

    const parts = text.split(/\s+/)
    const keyword = parts[0]?.toUpperCase() ?? ''
    const arg = parts[1] ?? ''

    // 模拟固件解析，回包时序也贴近真机
    switch (keyword) {
      case 'SPRAY':
        this.handleSpray(arg)
        break
      case 'STOP':
        this.handleStop()
        break
      case 'STATUS':
        this.later(120, () => this.emitStatus())
        break
      case 'PING':
        this.later(80, () => this.emitFromDevice('PONG'))
        break
      default:
        this.later(120, () => this.emitFromDevice('ERR UNKNOWN'))
        break
    }
    return true
  }

  private handleSpray(arg: string): void {
    if (!isSlot(arg)) {
      this.later(120, () => this.emitFromDevice('ERR SLOT'))
      return
    }

    const remain = this.sprayEndsAt - Date.now()
    if (this.sprayingSlot && remain > 0) {
      // 正在喷，拒绝新指令但不打断当前这次
      this.later(120, () => this.emitFromDevice(`BUSY ${Math.max(0, Math.round(remain))}`))
      return
    }

    const slot = arg
    this.sprayingSlot = slot
    this.sprayEndsAt = Date.now() + DEFAULT_SPRAY_MS

    this.later(150, () => this.emitFromDevice(`ACK ${slot} ${DEFAULT_SPRAY_MS}`))
    this.later(DEFAULT_SPRAY_MS, () => {
      if (this.sprayingSlot !== slot) return
      this.sprayingSlot = null
      this.sprayEndsAt = 0
      this.emitFromDevice(`DONE ${slot}`)
    })
  }

  private handleStop(): void {
    const slot = this.sprayingSlot
    this.sprayingSlot = null
    this.sprayEndsAt = 0
    if (slot) this.later(100, () => this.emitFromDevice(`DONE ${slot}`))
  }

  private emitStatus(): void {
    const remain = Math.max(0, this.sprayEndsAt - Date.now())
    if (this.sprayingSlot && remain > 0) {
      this.emitFromDevice(`STATUS SPRAYING ${this.sprayingSlot} ${Math.round(remain)}`)
    } else {
      this.emitFromDevice('STATUS IDLE 0 0')
    }
  }

  private emitFromDevice(raw: string): void {
    this.log('rx', raw)
    const message = parseLine(raw)
    if (message) this.messageEmitter.emit(message)
  }

  // ───────────────── 订阅 ─────────────────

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
