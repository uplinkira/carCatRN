/**
 * Mock 传输层：模拟一台按协议 v2 正常工作的 HaQimi 设备。
 *
 * 用途有两个，都很重要：
 * 1. 模拟器上没有蓝牙，UI 开发不能因此停摆
 * 2. 演示现场硬件翻车时，一个开关切过来继续演
 *
 * **它严格按根目录的 ble_protocol.md 行事**：回 READY / ACK / DONE / BUSY，
 * 喷香真的占用 10 秒。所以倒计时 UI、忙碌拒绝、按钮锁定这些都能在模拟器上测出来。
 */
import type { SprayCommand } from '@/models'
import { Emitter } from '@/utils/emitter'
import { makeId } from '@/utils/id'

import {
  crc32,
  parsePhotoLine,
  PHOTO_PRESETS,
  type ImgChunk,
  type PhotoMessage,
  type PhotoPreset,
} from './photoProtocol'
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

  /** 模拟一次图片传输的状态 */
  private photoId = 0
  private photoBytes: Uint8Array | null = null
  private photoChunkSize = 512
  /** 刻意丢掉的块，用来验证补传逻辑真的有效 */
  private droppedSeqs = new Set<number>()

  private photoEmitter = new Emitter<PhotoMessage>()
  private imgChunkEmitter = new Emitter<ImgChunk>()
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
      case 'PHOTO':
        this.handlePhoto(arg)
        break
      case 'IMG':
        this.handleImgControl(parts)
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

  // ───────────────── 图片传输模拟 ─────────────────

  /**
   * 生成一张假 JPEG 并按协议分块发出。
   *
   * 刻意丢掉两块，用来验证 App 的补传逻辑真的能工作 ——
   * 只测顺利路径的话，等真机丢包时才发现补传没写对就晚了。
   */
  private handlePhoto(arg: string): void {
    const preset = (PHOTO_PRESETS as readonly string[]).includes(arg.toUpperCase())
      ? (arg.toUpperCase() as PhotoPreset)
      : 'VGA'

    const sizeByPreset: Record<PhotoPreset, [number, string]> = {
      THUMB: [2 * 1024, '160x120'],
      VGA: [35 * 1024, '640x480'],
      XGA: [80 * 1024, '1024x768'],
      FULL: [200 * 1024, '1600x1200'],
    }
    const [bytes, dimensions] = sizeByPreset[preset]

    this.photoId += 1
    const id = this.photoId
    this.photoBytes = makeFakeJpeg(bytes)
    const chunks = Math.ceil(bytes / this.photoChunkSize)

    // 丢第 3 块和倒数第 2 块
    this.droppedSeqs = new Set([Math.min(3, chunks - 1), Math.max(0, chunks - 2)])

    this.later(400, () => {
      this.emitFromDevice(`IMG BEGIN ${id} 1 ${bytes} ${chunks} ${dimensions}`)
      this.pumpChunks(id, chunks, (seq) => !this.droppedSeqs.has(seq))
      // 模拟真机吞吐：MTU 517 下约 30 KB/s
      this.later(Math.round((bytes / 30000) * 1000), () => {
        const data = this.photoBytes
        if (data) this.emitFromDevice(`IMG END ${id} 1 ${crc32(data)}`)
      })
    })
  }

  private handleImgControl(parts: string[]): void {
    const verb = (parts[1] ?? '').toUpperCase()
    if (verb === 'RESEND') {
      const seqs = (parts[4] ?? '')
        .split(',')
        .map((v) => Number.parseInt(v, 10))
        .filter((n) => Number.isFinite(n))
      // 补传时不再丢包
      this.droppedSeqs.clear()
      this.later(150, () => {
        const data = this.photoBytes
        if (!data) return
        for (const seq of seqs) this.emitChunk(seq, data)
        const id = Number.parseInt(parts[2] ?? '0', 10)
        this.later(120, () => this.emitFromDevice(`IMG END ${id} 1 ${crc32(data)}`))
      })
    }
    if (verb === 'ABORT') {
      this.photoBytes = null
      this.droppedSeqs.clear()
    }
  }

  private pumpChunks(id: number, chunks: number, shouldSend: (seq: number) => boolean): void {
    const data = this.photoBytes
    if (!data) return
    // 分散在整个传输时长里发，让进度条真的动起来
    const totalMs = Math.round((data.length / 30000) * 1000)
    for (let seq = 0; seq < chunks; seq += 1) {
      if (!shouldSend(seq)) continue
      const at = Math.round((seq / chunks) * totalMs)
      this.later(at, () => {
        if (this.photoId !== id) return
        this.emitChunk(seq, data)
      })
    }
  }

  private emitChunk(seq: number, data: Uint8Array): void {
    const start = seq * this.photoChunkSize
    if (start >= data.length) return
    const payload = data.subarray(start, Math.min(start + this.photoChunkSize, data.length))
    this.imgChunkEmitter.emit({ seq, payload })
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
    if (raw.startsWith('IMG ')) {
      const photo = parsePhotoLine(raw)
      if (photo) {
        this.photoEmitter.emit(photo)
        return
      }
    }
    const message = parseLine(raw)
    if (message) this.messageEmitter.emit(message)
  }

  // ───────────────── 订阅 ─────────────────

  supportsPhoto(): boolean {
    return true
  }

  onPhotoMessage(listener: (message: PhotoMessage) => void): Unsubscribe {
    return this.photoEmitter.subscribe(listener)
  }

  onImgChunk(listener: (chunk: ImgChunk) => void): Unsubscribe {
    return this.imgChunkEmitter.subscribe(listener)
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
    this.photoEmitter.clear()
    this.imgChunkEmitter.clear()
    this.logEmitter.clear()
  }
}

/** 造一段带 JPEG 头尾的假数据，长度可控，内容确定（方便 CRC 对比） */
function makeFakeJpeg(size: number): Uint8Array {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff, 0xe0], 0)
  for (let i = 4; i < size - 2; i += 1) bytes[i] = (i * 31) & 0xff
  bytes.set([0xff, 0xd9], size - 2)
  return bytes
}
