/**
 * Web Bluetooth 传输层（浏览器专用）。
 *
 * ⚠️ Web Bluetooth 和原生 BLE 是两套完全不同的模型，不是简单移植。
 *    以下差异是 API 层面的硬限制，不是实现偷懒：
 *
 * 1. **不能程序化扫描**。没有 startScan / 设备列表 / RSSI。
 *    只能调 `navigator.bluetooth.requestDevice()` 弹出**浏览器自带**的选择器，
 *    用户在原生弹窗里选一台，网页才拿得到这台设备。
 *    → 所以这里的 startScan() 实际就是"弹选择器"，选完直接把那一台塞进列表。
 *
 * 2. **必须由用户手势触发**。requestDevice 只能在 click / tap 事件的调用栈里跑，
 *    自动重连、页面加载即扫描都做不到。
 *
 * 3. **必须 HTTPS**（localhost 除外）。http:// 下 navigator.bluetooth 直接是 undefined。
 *
 * 4. **Safari 和 iOS 全系不支持**。iOS 上所有浏览器内核都是 WebKit，
 *    所以 iPhone 的 Chrome 也不行。iOS 要连设备只能用原生 App。
 *
 * 5. **拿不到 RSSI**。信号强度在 UI 上会显示为"—"。
 *
 * 6. **刷新页面即断开**。没有后台保活。
 */
import type { SprayCommand } from '@/models'
import { Emitter } from '@/utils/emitter'
import { makeId } from '@/utils/id'

import {
  DEVICE_NAME_PREFIX,
  LEGACY,
  LineBuffer,
  NUS,
  buildRaw,
  buildSpray,
  parseLine,
  toHexFromText,
} from './protocol'
import { IMG_CHARACTERISTIC, parsePhotoLine } from './photoProtocol'
import type { ImgChunk, PhotoMessage } from './photoProtocol'
import type { DeviceMessage } from './protocol'
import type {
  BleLogEntry,
  ConnectionState,
  DeviceTransport,
  DiscoveredDevice,
  Unsubscribe,
} from './types'

/** 浏览器是否具备 Web Bluetooth 能力 */
export function isWebBluetoothAvailable(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.bluetooth !== 'undefined'
}

/** 不可用时给用户看的具体原因，别只说"不支持" */
export function webBluetoothUnavailableReason(): string {
  if (typeof navigator === 'undefined') return '当前环境不是浏览器'

  const ua = navigator.userAgent
  const isIOS = /iPad|iPhone|iPod/.test(ua)
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua)
  const insecure =
    typeof window !== 'undefined' &&
    window.location.protocol !== 'https:' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname)

  if (isIOS) {
    return 'iOS 上所有浏览器都用 WebKit 内核，均不支持 Web Bluetooth。请改用 iOS App 连接设备。'
  }
  if (isSafari) {
    return 'Safari 不支持 Web Bluetooth，请改用 Chrome / Edge，或使用手机 App。'
  }
  if (insecure) {
    return 'Web Bluetooth 要求 HTTPS。当前是 http:// 页面，请用 https 或 localhost 访问。'
  }
  return '当前浏览器不支持 Web Bluetooth，请改用 Chrome / Edge（桌面版或 Android 版）。'
}

export class WebDeviceTransport implements DeviceTransport {
  readonly kind = 'web' as const

  private state: ConnectionState = {
    status: 'disconnected',
    summary: '点击「搜索设备」，在浏览器弹窗中选择 HaQimi',
    deviceId: null,
    deviceName: null,
  }

  private device: BluetoothDevice | null = null
  private writeChar: BluetoothRemoteGATTCharacteristic | null = null
  private notifyChar: BluetoothRemoteGATTCharacteristic | null = null
  private onValueChanged: ((event: Event) => void) | null = null
  private onDisconnected: (() => void) | null = null
  /** 按 \n 重组分包，见 protocol.ts */
  private lineBuffer = new LineBuffer()

  private imgChar: BluetoothRemoteGATTCharacteristic | null = null
  private onImgValue: ((event: Event) => void) | null = null
  private imgAvailable = false

  private photoEmitter = new Emitter<PhotoMessage>()
  private imgChunkEmitter = new Emitter<ImgChunk>()
  private connectionEmitter = new Emitter<ConnectionState>()
  private devicesEmitter = new Emitter<DiscoveredDevice[]>()
  private messageEmitter = new Emitter<DeviceMessage>()
  private logEmitter = new Emitter<BleLogEntry>()

  constructor() {
    if (!isWebBluetoothAvailable()) {
      this.state = {
        status: 'unsupported',
        summary: webBluetoothUnavailableReason(),
        deviceId: null,
        deviceName: null,
      }
    }
  }

  getState(): ConnectionState {
    return this.state
  }

  private setState(patch: Partial<ConnectionState>): void {
    this.state = { ...this.state, ...patch }
    this.connectionEmitter.emit(this.state)
  }

  private log(direction: BleLogEntry['direction'], text: string, hex = ''): void {
    this.logEmitter.emit({
      id: makeId('log'),
      at: new Date().toISOString(),
      direction,
      text,
      hex,
    })
  }

  /**
   * 在 web 上"扫描"= 弹出浏览器的设备选择器。
   * 必须在用户点击的调用栈里执行，否则浏览器会抛 SecurityError。
   */
  async startScan(): Promise<void> {
    if (!isWebBluetoothAvailable()) {
      this.setState({ status: 'unsupported', summary: webBluetoothUnavailableReason() })
      return
    }

    this.setState({ status: 'scanning', summary: '请在浏览器弹窗中选择 HaQimi 设备...' })
    this.log('system', '打开浏览器设备选择器')

    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [NUS.SERVICE] }, { namePrefix: DEVICE_NAME_PREFIX }],
        optionalServices: [NUS.SERVICE, LEGACY.SERVICE],
      })

      this.device = device
      const entry: DiscoveredDevice = {
        id: device.id,
        name: device.name ?? 'HaQimi 设备',
        // Web Bluetooth 拿不到 RSSI，用哨兵值，UI 会显示"—"
        rssi: Number.NaN,
        subtitle: '浏览器已授权 · 信号强度不可见',
      }
      this.devicesEmitter.emit([entry])
      this.setState({ status: 'disconnected', summary: `已选择 ${entry.name}，点击即可连接` })
      this.log('system', `用户选择了 ${entry.name}`)
    } catch (error) {
      // 用户点"取消"也会走到这里，不算故障
      if (isUserCancel(error)) {
        this.setState({ status: 'disconnected', summary: '已取消选择设备' })
        this.log('system', '用户取消了设备选择')
        return
      }
      const reason = describeError(error)
      this.setState({ status: 'failed', summary: `选择设备失败：${reason}` })
      this.log('system', `选择设备失败：${reason}`)
    }
  }

  /** web 没有持续扫描，无需停止 */
  async stopScan(): Promise<void> {
    if (this.state.status === 'scanning') {
      this.setState({ status: 'disconnected', summary: '未连接设备' })
    }
  }

  async connect(deviceId: string): Promise<void> {
    const device = this.device
    if (!device || device.id !== deviceId || !device.gatt) {
      this.setState({ status: 'failed', summary: '设备已失效，请重新选择' })
      return
    }

    this.setState({
      status: 'connecting',
      summary: `正在连接 ${device.name ?? '设备'}...`,
      deviceId,
      deviceName: device.name ?? null,
    })

    try {
      const server = await device.gatt.connect()
      const channel = await this.resolveChannel(server)
      if (!channel) {
        this.setState({ status: 'failed', summary: '设备不支持 HaQimi 指令通道，请确认固件版本' })
        device.gatt.disconnect()
        return
      }

      this.writeChar = channel.write
      this.notifyChar = channel.notify

      await channel.notify.startNotifications()
      this.onValueChanged = (event: Event) => {
        const target = event.target as BluetoothRemoteGATTCharacteristic
        this.handleIncoming(target.value)
      }
      channel.notify.addEventListener('characteristicvaluechanged', this.onValueChanged)

      this.onDisconnected = () => {
        this.cleanup()
        this.setState({
          status: 'disconnected',
          summary: '设备已断开',
          deviceId: null,
          deviceName: null,
        })
        this.log('system', '设备断开')
      }
      device.addEventListener('gattserverdisconnected', this.onDisconnected)

      await this.subscribeImage(server, channel.serviceUUID)
      this.log('system', `通道就绪 service=${channel.serviceUUID.slice(0, 8)}`)
      this.setState({ status: 'ready', summary: '设备在线，指令通道已就绪' })
    } catch (error) {
      const reason = describeError(error)
      this.setState({ status: 'failed', summary: `连接失败：${reason}` })
      this.log('system', `连接失败：${reason}`)
    }
  }

  private async resolveChannel(server: BluetoothRemoteGATTServer): Promise<{
    serviceUUID: string
    write: BluetoothRemoteGATTCharacteristic
    notify: BluetoothRemoteGATTCharacteristic
  } | null> {
    // 优先 NUS
    try {
      const service = await server.getPrimaryService(NUS.SERVICE)
      const write = await service.getCharacteristic(NUS.RX)
      const notify = await service.getCharacteristic(NUS.TX)
      return { serviceUUID: NUS.SERVICE, write, notify }
    } catch {
      /* 落到下面的透传方案 */
    }

    // 回落到 FFE0 透传模块（读写通知同一个特征）
    try {
      const service = await server.getPrimaryService(LEGACY.SERVICE)
      const data = await service.getCharacteristic(LEGACY.DATA)
      return { serviceUUID: LEGACY.SERVICE, write: data, notify: data }
    } catch {
      return null
    }
  }

  private handleIncoming(value: DataView | undefined): void {
    if (!value) return
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    const chunk = new TextDecoder().decode(bytes)
    if (chunk.length === 0) return

    // 一个通知里可能有半条、一条或多条消息，交给缓冲区按 \n 切分。
    // 不做这步的话，设备连发两条时会粘成一条被丢弃。
    for (const line of this.lineBuffer.push(chunk)) {
      this.log('rx', line, toHexFromText(line))

      // 图片控制消息优先，剩下的才是 v2 控制协议
      const photo = parsePhotoLine(line)
      if (photo) {
        this.photoEmitter.emit(photo)
        continue
      }

      const message = parseLine(line)
      if (!message) continue
      if (message.kind === 'ready') {
        this.setState({ status: 'ready', summary: '设备在线，指令通道已就绪' })
      }
      this.messageEmitter.emit(message)
    }
  }

  async disconnect(): Promise<void> {
    const device = this.device
    if (!device?.gatt?.connected) {
      this.setState({ status: 'disconnected', summary: '当前没有已连接设备' })
      return
    }
    device.gatt.disconnect()
    this.cleanup()
    this.setState({
      status: 'disconnected',
      summary: '已断开连接',
      deviceId: null,
      deviceName: null,
    })
  }

  /** 固件没实现图片传输时这个特征不存在，属于正常情况 */
  private async subscribeImage(
    server: BluetoothRemoteGATTServer,
    serviceUUID: string,
  ): Promise<void> {
    this.imgAvailable = false
    try {
      const service = await server.getPrimaryService(serviceUUID)
      const img = await service.getCharacteristic(IMG_CHARACTERISTIC)
      await img.startNotifications()
      this.onImgValue = (event: Event) => {
        const target = event.target as BluetoothRemoteGATTCharacteristic
        const value = target.value
        if (!value) return
        const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
        if (bytes.length <= 2) return
        const seq = (bytes[0] ?? 0) | ((bytes[1] ?? 0) << 8)
        this.imgChunkEmitter.emit({ seq, payload: bytes.subarray(2) })
      }
      img.addEventListener('characteristicvaluechanged', this.onImgValue)
      this.imgChar = img
      this.imgAvailable = true
      this.log('system', '图片通道已就绪')
    } catch {
      this.log('system', '固件未提供图片特征，拍照功能不可用')
    }
  }

  supportsPhoto(): boolean {
    return this.imgAvailable
  }

  onPhotoMessage(listener: (message: PhotoMessage) => void): Unsubscribe {
    return this.photoEmitter.subscribe(listener)
  }

  onImgChunk(listener: (chunk: ImgChunk) => void): Unsubscribe {
    return this.imgChunkEmitter.subscribe(listener)
  }

  private cleanup(): void {
    this.lineBuffer.reset()
    if (this.imgChar && this.onImgValue) {
      this.imgChar.removeEventListener('characteristicvaluechanged', this.onImgValue)
    }
    this.imgChar = null
    this.onImgValue = null
    this.imgAvailable = false
    if (this.notifyChar && this.onValueChanged) {
      this.notifyChar.removeEventListener('characteristicvaluechanged', this.onValueChanged)
    }
    if (this.device && this.onDisconnected) {
      this.device.removeEventListener('gattserverdisconnected', this.onDisconnected)
    }
    this.onValueChanged = null
    this.onDisconnected = null
    this.writeChar = null
    this.notifyChar = null
  }

  async send(command: SprayCommand): Promise<boolean> {
    return this.writeLine(buildSpray(command.slot))
  }

  async sendRaw(line: string): Promise<boolean> {
    return this.writeLine(buildRaw(line))
  }

  private async writeLine(line: string): Promise<boolean> {
    const char = this.writeChar
    if (!char || !this.device?.gatt?.connected) {
      this.setState({ summary: '请先连接 HaQimi 设备' })
      return false
    }

    const payload = new TextEncoder().encode(line)
    try {
      // 优先无响应写（速度快）；固件只声明了带响应写时回落
      if (char.properties.writeWithoutResponse) {
        await char.writeValueWithoutResponse(payload)
      } else {
        await char.writeValueWithResponse(payload)
      }
      const shown = line.trimEnd()
      this.log('tx', shown, toHexFromText(shown))
      return true
    } catch (error) {
      const reason = describeError(error)
      this.setState({ summary: `指令发送失败：${reason}` })
      this.log('system', `发送失败：${reason}`)
      return false
    }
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
    this.cleanup()
    this.device?.gatt?.disconnect()
    this.device = null
    this.connectionEmitter.clear()
    this.devicesEmitter.clear()
    this.messageEmitter.clear()
    this.photoEmitter.clear()
    this.imgChunkEmitter.clear()
    this.logEmitter.clear()
  }
}

function isUserCancel(error: unknown): boolean {
  return error instanceof Error && error.name === 'NotFoundError'
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}
