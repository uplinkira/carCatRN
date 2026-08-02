/**
 * 设备业务编排。
 *
 * 职责边界：把「业务对象」翻译成「传输层指令」，并把传输层事件翻译成业务语义。
 * 它不认识 UUID（那是 core/ble/protocol.ts 的事），也不认识 UI（那是 store 的事）。
 */
import { commandForFamily, commandForRecipe, type ScentFamily, type ScentRecipe } from '@/models'
import { getTransport } from '@/core/ble'
import type {
  BleLogEntry,
  ConnectionState,
  DeviceMessage,
  DeviceTransport,
  DiscoveredDevice,
  Unsubscribe,
} from '@/core/ble'

export interface DeviceService {
  readonly transportKind: DeviceTransport['kind']
  getState(): ConnectionState
  startScan(): Promise<void>
  stopScan(): Promise<void>
  connect(deviceId: string): Promise<void>
  disconnect(): Promise<void>
  sprayFamily(family: ScentFamily): Promise<boolean>
  sprayRecipe(recipe: ScentRecipe): Promise<boolean>
  replayRecipe(recipe: ScentRecipe): Promise<boolean>
  onConnectionChange(listener: (state: ConnectionState) => void): Unsubscribe
  onDevicesChange(listener: (devices: DiscoveredDevice[]) => void): Unsubscribe
  onMessage(listener: (message: DeviceMessage) => void): Unsubscribe
  onLog(listener: (entry: BleLogEntry) => void): Unsubscribe
}

function create(transport: DeviceTransport): DeviceService {
  return {
    transportKind: transport.kind,
    getState: () => transport.getState(),
    startScan: () => transport.startScan(),
    stopScan: () => transport.stopScan(),
    connect: (deviceId) => transport.connect(deviceId),
    disconnect: () => transport.disconnect(),

    // 三个入口分别带上 origin，日志里能看出指令是从哪触发的。
    // 关键点：指令码由香调推导，不再像 Swift 版那样写死 "1"。
    sprayFamily: (family) => transport.send(commandForFamily(family, 'quick')),
    sprayRecipe: (recipe) => transport.send(commandForRecipe(recipe, 'recipe')),
    replayRecipe: (recipe) => transport.send(commandForRecipe(recipe, 'replay')),

    onConnectionChange: (listener) => transport.onConnectionChange(listener),
    onDevicesChange: (listener) => transport.onDevicesChange(listener),
    onMessage: (listener) => transport.onMessage(listener),
    onLog: (listener) => transport.onLog(listener),
  }
}

let instance: DeviceService | null = null

export function getDeviceService(): DeviceService {
  if (!instance) instance = create(getTransport())
  return instance
}
