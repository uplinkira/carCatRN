/**
 * 设备状态。这是 App 里唯一知道「设备现在什么样」的地方。
 *
 * 开发原则 §2.5：每次蓝牙操作失败，UI 都要有人话反馈。所以这里维护两条文案：
 * - connection.summary  设备/连接层面的状态（"正在搜索..."、"设备已断开"）
 * - lastCommandMessage  指令层面的反馈（"设备已执行喷香指令 5"）
 * 两条分开，是因为它们的生命周期不同，混在一起会互相覆盖。
 */
import type { StateCreator } from 'zustand'

import type { BleLogEntry, ConnectionState, DiscoveredDevice, TransportKind } from '@/core/ble'
import { describeDeviceMessage } from '@/core/ble'
import { StorageKey, readString, writeString } from '@/core/storage'
import type { Device, ScentFamily, ScentRecipe } from '@/models'
import { mockDevice } from '@/mock'
import { getDeviceService } from '@/services/deviceService'
import { haptic } from '@/theme'

import type { Store } from './index'

/** 调试日志上限。联调时收发很密，不封顶会吃光内存。 */
const LOG_LIMIT = 300

export interface DeviceSlice {
  device: Device
  connection: ConnectionState
  discovered: DiscoveredDevice[]
  lastCommandMessage: string
  bleLog: BleLogEntry[]
  /** 当前用的是原生蓝牙 / 浏览器蓝牙 / Mock，UI 要显眼地告诉用户 */
  transportKind: TransportKind
  /** 上次连接过的设备，用于"重连上次设备" */
  lastDeviceId: string | null

  /** 订阅传输层事件。在根布局挂载时调一次，返回清理函数。 */
  initDevice: () => () => void
  startScan: () => Promise<void>
  stopScan: () => Promise<void>
  connectDevice: (deviceId: string) => Promise<void>
  disconnectDevice: () => Promise<void>
  sprayFamily: (family: ScentFamily) => Promise<boolean>
  sprayRecipe: (recipe: ScentRecipe) => Promise<boolean>
  replayRecipe: (recipe: ScentRecipe) => Promise<boolean>
  clearBleLog: () => void
  /** 内部用：统一处理一次喷香的触感与文案 */
  afterSpray: (ok: boolean, feedback: string) => void
}

export const createDeviceSlice: StateCreator<Store, [], [], DeviceSlice> = (set, get) => ({
  device: mockDevice,
  connection: {
    status: 'disconnected',
    summary: '正在初始化蓝牙...',
    deviceId: null,
    deviceName: null,
  },
  discovered: [],
  lastCommandMessage: '连接设备后可直接喷香',
  bleLog: [],
  transportKind: 'mock',
  lastDeviceId: readString(StorageKey.lastDeviceId),

  initDevice: () => {
    const service = getDeviceService()
    set({ transportKind: service.transportKind, connection: service.getState() })

    const unsubs = [
      service.onConnectionChange((connection) => {
        set((state) => ({
          connection,
          // 设备在线与否只认连接状态，不许别处伪造
          device: {
            ...state.device,
            isOnline: connection.status === 'ready',
            name: connection.deviceName ?? state.device.name,
            serialNumber: connection.deviceId ?? '未连接',
          },
        }))

        if (connection.status === 'ready' && connection.deviceId) {
          writeString(StorageKey.lastDeviceId, connection.deviceId)
          set({ lastDeviceId: connection.deviceId })
        }
      }),

      service.onDevicesChange((discovered) => set({ discovered })),

      service.onMessage((message) => {
        set({ lastCommandMessage: describeDeviceMessage(message) })
        if (message.kind === 'ack') haptic.success()
        if (message.kind === 'ignored') haptic.warning()
      }),

      service.onLog((entry) => {
        set((state) => ({ bleLog: [entry, ...state.bleLog].slice(0, LOG_LIMIT) }))
      }),
    ]

    return () => unsubs.forEach((off) => off())
  },

  startScan: async () => {
    haptic.light()
    await getDeviceService().startScan()
  },

  stopScan: async () => {
    await getDeviceService().stopScan()
  },

  connectDevice: async (deviceId) => {
    haptic.light()
    await getDeviceService().connect(deviceId)
  },

  disconnectDevice: async () => {
    await getDeviceService().disconnect()
    set({ lastCommandMessage: '连接设备后可直接喷香' })
  },

  sprayFamily: async (family) => {
    const ok = await getDeviceService().sprayFamily(family)
    get().afterSpray(ok, `正在喷香「${family}」`)
    return ok
  },

  sprayRecipe: async (recipe) => {
    const ok = await getDeviceService().sprayRecipe(recipe)
    get().afterSpray(ok, `正在喷香「${recipe.name}」`)
    if (ok) get().consumeForRecipe(recipe)
    return ok
  },

  replayRecipe: async (recipe) => {
    const ok = await getDeviceService().replayRecipe(recipe)
    get().afterSpray(ok, `正在重放「${recipe.name}」`)
    if (ok) get().consumeForRecipe(recipe)
    return ok
  },

  clearBleLog: () => set({ bleLog: [] }),

  afterSpray: (ok, feedback) => {
    if (ok) {
      haptic.medium()
      set((state) => ({
        connection: { ...state.connection, summary: feedback },
        lastCommandMessage: '指令已发送，等待设备响应',
      }))
    } else {
      haptic.warning()
      // 失败文案由传输层写进 connection.summary（它才知道具体失败原因），
      // 这里只负责把它同步到指令栏，保证用户在任何页面都看得到。
      set((state) => ({ lastCommandMessage: state.connection.summary }))
    }
  },
})
