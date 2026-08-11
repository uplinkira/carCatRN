/**
 * 真实 BLE 传输层，基于 react-native-ble-plx。
 *
 * 这一层只做「字节进、字节出」和连接状态维护，不懂业务。
 * 业务语义（哪个香调对应哪个指令码）在 models/sprayCommand.ts，
 * 线上格式（UUID / base64 / 回包解析）在 protocol.ts。
 */
import {
  BleError,
  BleManager,
  State as BleState,
  type Characteristic,
  type Device as BleDevice,
  type Subscription,
} from 'react-native-ble-plx'
import { Platform } from 'react-native'

import type { SprayCommand } from '@/models'
import { Emitter } from '@/utils/emitter'
import { makeId } from '@/utils/id'

import { ensureBlePermissions } from './permissions'
import {
  DEVICE_NAME_PREFIX,
  LEGACY,
  LineBuffer,
  NUS,
  PREFERRED_MTU,
  SCAN_SERVICE_UUIDS,
  buildRaw,
  buildSpray,
  decodePayload,
  encodePayload,
  parseLine,
  toHexFromText,
} from './protocol'
import { IMG_CHARACTERISTIC, parseImgChunk, parsePhotoLine } from './photoProtocol'
import type { ImgChunk, PhotoMessage } from './photoProtocol'
import type {
  BleLogEntry,
  ConnectionState,
  DeviceTransport,
  DiscoveredDevice,
  Unsubscribe,
} from './types'
import type { DeviceMessage } from './protocol'

const SCAN_TIMEOUT_MS = 15_000

/** 一次连接里选定的通道 */
interface Channel {
  serviceUUID: string
  writeUUID: string
  notifyUUID: string
  /** 特征是否支持带响应写。不支持就用 withoutResponse。 */
  writeWithResponse: boolean
}

export class BleDeviceTransport implements DeviceTransport {
  readonly kind = 'ble' as const

  private manager = new BleManager()
  private state: ConnectionState = {
    status: 'disconnected',
    summary: '正在初始化蓝牙...',
    deviceId: null,
    deviceName: null,
  }

  private discovered = new Map<string, DiscoveredDevice>()
  private connected: BleDevice | null = null
  private channel: Channel | null = null
  private notifySub: Subscription | null = null
  private disconnectSub: Subscription | null = null
  private stateSub: Subscription | null = null
  private scanTimer: ReturnType<typeof setTimeout> | null = null
  private poweredOn = false
  /** 按 \n 重组分包，见 protocol.ts 的说明 */
  private lineBuffer = new LineBuffer()

  /** IMG 特征的订阅；固件没实现图片传输时为 null */
  private imgSub: Subscription | null = null
  private imgAvailable = false

  private photoEmitter = new Emitter<PhotoMessage>()
  private imgChunkEmitter = new Emitter<ImgChunk>()
  private connectionEmitter = new Emitter<ConnectionState>()
  private devicesEmitter = new Emitter<DiscoveredDevice[]>()
  private messageEmitter = new Emitter<DeviceMessage>()
  private logEmitter = new Emitter<BleLogEntry>()

  constructor() {
    this.stateSub = this.manager.onStateChange((bleState) => {
      this.handleAdapterState(bleState)
    }, true)
  }

  // ───────────────── 状态与日志 ─────────────────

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

  private handleAdapterState(bleState: BleState): void {
    switch (bleState) {
      case BleState.PoweredOn:
        this.poweredOn = true
        if (this.state.status === 'poweredOff' || this.state.status === 'unauthorized') {
          this.setState({ status: 'disconnected', summary: '蓝牙已就绪，可以搜索设备' })
        } else if (!this.connected) {
          this.setState({ status: 'disconnected', summary: '未连接设备' })
        }
        this.log('system', '蓝牙已开启')
        break
      case BleState.PoweredOff:
        this.poweredOn = false
        this.setState({ status: 'poweredOff', summary: '蓝牙已关闭，请在系统设置中开启' })
        this.log('system', '蓝牙已关闭')
        break
      case BleState.Unauthorized:
        this.poweredOn = false
        this.setState({ status: 'unauthorized', summary: '未授权使用蓝牙，请到系统设置中开启权限' })
        break
      case BleState.Unsupported:
        this.poweredOn = false
        this.setState({ status: 'unsupported', summary: '当前设备不支持蓝牙（模拟器无法使用）' })
        break
      default:
        // Resetting / Unknown —— 过渡态，不改 UI，避免状态抖动
        break
    }
  }

  // ───────────────── 扫描 ─────────────────

  async startScan(): Promise<void> {
    const permission = await ensureBlePermissions()
    if (!permission.granted) {
      this.setState({ status: 'unauthorized', summary: permission.reason })
      this.log('system', `权限被拒：${permission.reason}`)
      return
    }

    if (!this.poweredOn) {
      this.log('system', '蓝牙未就绪，扫描已取消')
      return
    }

    this.discovered.clear()
    this.devicesEmitter.emit([])
    this.setState({ status: 'scanning', summary: '正在搜索附近的 HaQimi 设备...' })
    this.log('system', '开始扫描')

    this.manager.startDeviceScan(
      SCAN_SERVICE_UUIDS,
      { allowDuplicates: false },
      (error, device) => {
        if (error) {
          this.setState({ status: 'failed', summary: `扫描失败：${describeError(error)}` })
          this.log('system', `扫描失败：${describeError(error)}`)
          void this.stopScan()
          return
        }
        if (device) this.trackDiscovered(device)
      },
    )

    this.scanTimer = setTimeout(() => {
      void this.stopScan()
      if (this.discovered.size === 0) {
        this.setState({
          status: 'disconnected',
          summary: '没有找到 HaQimi 设备，请确认设备已上电并靠近手机',
        })
      }
    }, SCAN_TIMEOUT_MS)
  }

  async stopScan(): Promise<void> {
    if (this.scanTimer) {
      clearTimeout(this.scanTimer)
      this.scanTimer = null
    }
    this.manager.stopDeviceScan()
    if (this.state.status === 'scanning') {
      const found = this.discovered.size
      this.setState({
        status: 'disconnected',
        summary: found > 0 ? `搜索完成，找到 ${found} 台设备` : '未连接设备',
      })
    }
    this.log('system', '停止扫描')
  }

  private trackDiscovered(device: BleDevice): void {
    const name = device.name ?? device.localName ?? ''

    // 有些透传模块不在广播包里带 service UUID，靠名字兜底
    const looksLikeOurs =
      name.startsWith(DEVICE_NAME_PREFIX) ||
      (device.serviceUUIDs ?? []).some((uuid) => SCAN_SERVICE_UUIDS.includes(uuid.toLowerCase()))
    if (!looksLikeOurs) return

    const rssi = device.rssi ?? -127
    const shortId = device.id
      .replace(/[^0-9A-Fa-f]/g, '')
      .slice(0, 8)
      .toUpperCase()

    this.discovered.set(device.id, {
      id: device.id,
      name: name.length > 0 ? name : `HaQimi 设备 ${shortId}`,
      rssi,
      subtitle: `RSSI ${rssi} dBm · BLE UART`,
    })

    this.devicesEmitter.emit(Array.from(this.discovered.values()).sort((a, b) => b.rssi - a.rssi))
  }

  // ───────────────── 连接 ─────────────────

  async connect(deviceId: string): Promise<void> {
    await this.stopScan()

    const known = this.discovered.get(deviceId)
    this.setState({
      status: 'connecting',
      summary: `正在连接 ${known?.name ?? '设备'}...`,
      deviceId,
      deviceName: known?.name ?? null,
    })
    this.log('system', `连接 ${deviceId}`)

    try {
      let device = await this.manager.connectToDevice(deviceId, { timeout: 10_000 })

      // Android 上主动协商更大的 MTU，为 P5 的 JSON 状态上报留空间。
      // iOS 由系统自动协商，调用会直接失败，所以跳过。
      if (Platform.OS === 'android') {
        try {
          device = await device.requestMTU(PREFERRED_MTU)
          this.log('system', `MTU 协商为 ${device.mtu}`)
        } catch {
          this.log('system', 'MTU 协商失败，使用默认 23 字节')
        }
      }

      device = await device.discoverAllServicesAndCharacteristics()
      this.connected = device
      this.setState({
        status: 'connected',
        summary: `${device.name ?? '设备'} 已连接，正在准备指令通道...`,
        deviceName: device.name ?? known?.name ?? null,
      })

      const channel = await this.resolveChannel(device)
      if (!channel) {
        this.setState({
          status: 'failed',
          summary: '设备不支持 HaQimi 指令通道，请确认固件版本',
        })
        this.log('system', '未找到可用的读写特征')
        await this.disconnect()
        return
      }
      this.channel = channel
      this.log(
        'system',
        `通道就绪 service=${short(channel.serviceUUID)} write=${short(channel.writeUUID)} notify=${short(channel.notifyUUID)}`,
      )

      this.subscribeNotifications(device, channel)
      await this.subscribeImage(device, channel.serviceUUID)
      this.watchDisconnect(device)

      // 有些固件不主动发 ready。这里先标 ready，收到真的 'ready' 再刷新文案，
      // 否则会出现"连上了但按钮全灰"的死锁。
      this.setState({ status: 'ready', summary: '设备在线，指令通道已就绪' })
    } catch (error) {
      const reason = describeError(error)
      this.setState({ status: 'failed', summary: `连接失败：${reason}` })
      this.log('system', `连接失败：${reason}`)
    }
  }

  /** 优先 NUS，回落到 FFE0 透传，最后兜底扫所有特征找可写+可通知的组合 */
  private async resolveChannel(device: BleDevice): Promise<Channel | null> {
    const services = await device.services()

    const nus = services.find((s) => s.uuid.toLowerCase() === NUS.SERVICE)
    if (nus) {
      const chars = await nus.characteristics()
      const write = findChar(chars, NUS.RX)
      const notify = findChar(chars, NUS.TX)
      if (write && notify) {
        return {
          serviceUUID: nus.uuid,
          writeUUID: write.uuid,
          notifyUUID: notify.uuid,
          writeWithResponse: write.isWritableWithResponse,
        }
      }
    }

    const legacy = services.find((s) => s.uuid.toLowerCase() === LEGACY.SERVICE)
    if (legacy) {
      const chars = await legacy.characteristics()
      const data = findChar(chars, LEGACY.DATA)
      if (data) {
        return {
          serviceUUID: legacy.uuid,
          writeUUID: data.uuid,
          notifyUUID: data.uuid,
          writeWithResponse: data.isWritableWithResponse,
        }
      }
    }

    for (const service of services) {
      const chars = await service.characteristics()
      const write = chars.find((c) => c.isWritableWithResponse || c.isWritableWithoutResponse)
      const notify = chars.find((c) => c.isNotifiable || c.isIndicatable)
      if (write && notify) {
        return {
          serviceUUID: service.uuid,
          writeUUID: write.uuid,
          notifyUUID: notify.uuid,
          writeWithResponse: write.isWritableWithResponse,
        }
      }
    }

    return null
  }

  private subscribeNotifications(device: BleDevice, channel: Channel): void {
    this.notifySub?.remove()
    this.notifySub = device.monitorCharacteristicForService(
      channel.serviceUUID,
      channel.notifyUUID,
      (error, characteristic) => {
        if (error) {
          // 主动断开时也会走到这里，不当作故障
          if (this.connected) this.log('system', `通知订阅中断：${describeError(error)}`)
          return
        }
        const chunk = decodePayload(characteristic?.value)
        if (chunk.length === 0) return

        // 一个通知里可能有半条、一条或多条消息，交给缓冲区按 \n 切分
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
      },
    )
  }

  /**
   * 订阅图片二进制特征。
   *
   * 固件没实现图片传输时这个特征不存在 —— 那是正常情况，不当错误处理，
   * 只是把 supportsPhoto() 置为 false，UI 会提示「当前固件不支持拍照」。
   */
  private async subscribeImage(device: BleDevice, serviceUUID: string): Promise<void> {
    this.imgSub?.remove()
    this.imgSub = null
    this.imgAvailable = false

    try {
      const service = (await device.services()).find((s) => s.uuid.toLowerCase() === serviceUUID)
      if (!service) return
      const chars = await service.characteristics()
      const img = chars.find((c) => c.uuid.toLowerCase() === IMG_CHARACTERISTIC)
      if (!img) {
        this.log('system', '固件未提供图片特征，拍照功能不可用')
        return
      }

      this.imgAvailable = true
      this.imgSub = device.monitorCharacteristicForService(
        serviceUUID,
        img.uuid,
        (error, characteristic) => {
          if (error) return
          const parsed = parseImgChunk(characteristic?.value)
          if (parsed) this.imgChunkEmitter.emit(parsed)
        },
      )
      this.log('system', '图片通道已就绪')
    } catch (error) {
      this.log('system', `订阅图片特征失败：${describeError(error)}`)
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

  private watchDisconnect(device: BleDevice): void {
    this.disconnectSub?.remove()
    this.disconnectSub = device.onDisconnected((error) => {
      this.cleanupConnection()
      const suffix = error ? `：${describeError(error)}` : ''
      this.setState({
        status: 'disconnected',
        summary: `设备已断开${suffix}`,
        deviceId: null,
        deviceName: null,
      })
      this.log('system', `设备断开${suffix}`)
    })
  }

  async disconnect(): Promise<void> {
    const device = this.connected
    if (!device) {
      this.setState({ status: 'disconnected', summary: '当前没有已连接设备' })
      return
    }
    this.setState({ summary: `正在断开 ${device.name ?? '设备'}...` })
    try {
      await this.manager.cancelDeviceConnection(device.id)
    } catch (error) {
      this.log('system', `断开时出错：${describeError(error)}`)
    }
    this.cleanupConnection()
    this.setState({
      status: 'disconnected',
      summary: '已断开连接',
      deviceId: null,
      deviceName: null,
    })
  }

  private cleanupConnection(): void {
    this.lineBuffer.reset()
    this.imgSub?.remove()
    this.imgSub = null
    this.imgAvailable = false
    this.notifySub?.remove()
    this.notifySub = null
    this.disconnectSub?.remove()
    this.disconnectSub = null
    this.connected = null
    this.channel = null
  }

  // ───────────────── 发送 ─────────────────

  async send(command: SprayCommand): Promise<boolean> {
    return this.writeLine(buildSpray(command.slot))
  }

  async sendRaw(line: string): Promise<boolean> {
    return this.writeLine(buildRaw(line))
  }

  private async writeLine(line: string): Promise<boolean> {
    if (!this.poweredOn) {
      this.setState({ summary: '蓝牙不可用，无法发送指令' })
      return false
    }
    const device = this.connected
    const channel = this.channel
    if (!device || !channel) {
      this.setState({ summary: '请先连接 HaQimi 设备' })
      return false
    }

    try {
      const payload = encodePayload(line)
      if (channel.writeWithResponse) {
        await device.writeCharacteristicWithResponseForService(
          channel.serviceUUID,
          channel.writeUUID,
          payload,
        )
      } else {
        await device.writeCharacteristicWithoutResponseForService(
          channel.serviceUUID,
          channel.writeUUID,
          payload,
        )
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
    if (this.scanTimer) clearTimeout(this.scanTimer)
    this.cleanupConnection()
    this.stateSub?.remove()
    this.connectionEmitter.clear()
    this.devicesEmitter.clear()
    this.messageEmitter.clear()
    this.photoEmitter.clear()
    this.imgChunkEmitter.clear()
    this.logEmitter.clear()
    this.manager.destroy()
  }
}

function findChar(chars: Characteristic[], uuid: string): Characteristic | undefined {
  return chars.find((c) => c.uuid.toLowerCase() === uuid)
}

function short(uuid: string): string {
  return uuid.slice(0, 8)
}

function describeError(error: unknown): string {
  if (error instanceof BleError) return error.reason ?? error.message
  if (error instanceof Error) return error.message
  return String(error)
}
