/**
 * 设备业务编排。
 *
 * 职责边界：把「业务对象」翻译成「传输层指令」，并把传输层事件翻译成业务语义。
 * 它不认识 UUID（那是 core/ble/protocol.ts 的事），也不认识 UI（那是 store 的事）。
 */
import { getTransport } from '@/core/ble'
import type {
  BleLogEntry,
  ConnectionState,
  DeviceMessage,
  DeviceTransport,
  DiscoveredDevice,
  Unsubscribe,
} from '@/core/ble'
import { buildPing, buildStatus, buildStop } from '@/core/ble'
import {
  resolveByFamily,
  resolveByRecipe,
  type ScentFamily,
  type ScentRecipe,
  type SprayCommand,
  type SprayResolution,
} from '@/models'

/** 发出一条喷香指令的结果。UI 靠它区分「没装这个香」和「设备没连上」。 */
export type SprayOutcome = { ok: true; command: SprayCommand } | { ok: false; reason: string }

export interface DeviceService {
  readonly transportKind: DeviceTransport['kind']
  getState(): ConnectionState
  startScan(): Promise<void>
  stopScan(): Promise<void>
  connect(deviceId: string): Promise<void>
  disconnect(): Promise<void>

  sprayFamily(family: ScentFamily, origin?: SprayCommand['origin']): Promise<SprayOutcome>
  sprayRecipe(recipe: ScentRecipe, origin?: SprayCommand['origin']): Promise<SprayOutcome>
  sprayCommand(command: SprayCommand): Promise<SprayOutcome>

  stopSpray(): Promise<boolean>
  queryStatus(): Promise<boolean>
  ping(): Promise<boolean>
  sendRaw(line: string): Promise<boolean>

  onConnectionChange(listener: (state: ConnectionState) => void): Unsubscribe
  onDevicesChange(listener: (devices: DiscoveredDevice[]) => void): Unsubscribe
  onMessage(listener: (message: DeviceMessage) => void): Unsubscribe
  onLog(listener: (entry: BleLogEntry) => void): Unsubscribe
}

function create(transport: DeviceTransport): DeviceService {
  async function dispatch(resolution: SprayResolution): Promise<SprayOutcome> {
    // 香调没装在机器上 —— 这不是通信失败，要和「没连上」区分开
    if (!resolution.ok) return { ok: false, reason: resolution.reason }

    const written = await transport.send(resolution.command)
    if (!written) return { ok: false, reason: transport.getState().summary }
    return { ok: true, command: resolution.command }
  }

  return {
    transportKind: transport.kind,
    getState: () => transport.getState(),
    startScan: () => transport.startScan(),
    stopScan: () => transport.stopScan(),
    connect: (deviceId) => transport.connect(deviceId),
    disconnect: () => transport.disconnect(),

    // 三个入口都带上 origin，日志里能看出指令是从哪触发的。
    // 关键点：槽位由香调推导，不像 Swift 版那样写死。
    sprayFamily: (family, origin = 'quick') => dispatch(resolveByFamily(family, origin)),
    sprayRecipe: (recipe, origin = 'recipe') => dispatch(resolveByRecipe(recipe, origin)),
    sprayCommand: (command) => dispatch({ ok: true, command }),

    stopSpray: () => transport.sendRaw(buildStop()),
    queryStatus: () => transport.sendRaw(buildStatus()),
    ping: () => transport.sendRaw(buildPing()),
    sendRaw: (line) => transport.sendRaw(line),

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
