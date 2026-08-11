/**
 * 设备状态。这是 App 里唯一知道「设备现在什么样」的地方。
 *
 * 开发原则 §2.5：每次蓝牙操作失败，UI 都要有人话反馈。所以这里维护两条文案：
 * - connection.summary  连接层面（"正在搜索..."、"设备已断开"）
 * - lastCommandMessage  指令层面（"开始喷香，约 10 秒"）
 * 两条分开，是因为生命周期不同，混在一起会互相覆盖。
 *
 * ⭐ 喷香会话（spray）是这个 slice 最复杂的部分，见 SpraySession 的注释。
 */
import type { StateCreator } from 'zustand'

import { ACK_TIMEOUT_MS, DEFAULT_SPRAY_MS, DONE_GRACE_MS, describeDeviceMessage } from '@/core/ble'
import type {
  BleLogEntry,
  ConnectionState,
  DiscoveredDevice,
  Slot,
  TransportKind,
} from '@/core/ble'
import { StorageKey, readString, writeString } from '@/core/storage'
import type { Device, ScentFamily, ScentRecipe } from '@/models'
import { mockDevice } from '@/mock'
import { getDeviceService, type SprayOutcome } from '@/services/deviceService'
import { teardownPhoto } from './photoSlice'
import { haptic } from '@/theme'

import type { Store } from './index'

/** 调试日志上限。联调时收发很密，不封顶会吃光内存。 */
const LOG_LIMIT = 300

/**
 * 一次喷香的生命周期：
 *
 *   idle ──点击──> pending ──收到 ACK──> spraying ──收到 DONE──> idle
 *                    │                       │
 *                    └─ 2 秒没 ACK ─> idle    └─ 时长+3秒没 DONE ─> idle（兜底）
 *
 * 为什么要拆这么细：喷香固定 10 秒，这 10 秒里按钮必须锁住并显示倒计时，
 * 否则用户会连点，设备只会回 BUSY，体验很差。
 * 而固件可能没实现 DONE，所以必须有本地兜底，不然按钮永远解不开。
 */
export interface SpraySession {
  phase: 'idle' | 'pending' | 'spraying'
  slot: Slot | null
  /** 香水名，倒计时文案里显示 */
  label: string
  /** 本次总时长，以 ACK 回报的为准 */
  durationMs: number
  /** 结束时刻的时间戳，倒计时靠它算 */
  endsAt: number
}

const IDLE_SESSION: SpraySession = {
  phase: 'idle',
  slot: null,
  label: '',
  durationMs: DEFAULT_SPRAY_MS,
  endsAt: 0,
}

/** 模块级定时器：不放进 store，避免参与状态比较引发多余渲染 */
let ackTimer: ReturnType<typeof setTimeout> | null = null
let doneTimer: ReturnType<typeof setTimeout> | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null

/** ensureDevice 建立的订阅，卸载时统一清理 */
let bleUnsubs: (() => void)[] = []

function teardownBle(): void {
  bleUnsubs.forEach((off) => off())
  bleUnsubs = []
  teardownPhoto()
}

function clearSprayTimers(): void {
  if (ackTimer) clearTimeout(ackTimer)
  if (doneTimer) clearTimeout(doneTimer)
  if (tickTimer) clearInterval(tickTimer)
  ackTimer = null
  doneTimer = null
  tickTimer = null
}

export interface DeviceSlice {
  device: Device
  connection: ConnectionState
  discovered: DiscoveredDevice[]
  lastCommandMessage: string
  bleLog: BleLogEntry[]
  transportKind: TransportKind
  lastDeviceId: string | null
  /** 固件版本，来自 READY */
  firmware: string | null

  /** ⭐ 当前喷香会话 */
  spray: SpraySession
  /** 倒计时剩余秒数，每 200ms 刷新；idle 时为 0 */
  sprayRemainSec: number

  /** 蓝牙传输层是否已初始化（懒加载，用到才建） */
  bleInitialized: boolean

  /** 根布局挂载时调用。**不碰蓝牙**，只返回清理函数。 */
  initDevice: () => () => void
  /**
   * 真正初始化蓝牙。幂等。
   *
   * 只在用户确实需要蓝牙时调用（进配对页、进调试页、按喷香键）。
   * 启动时不调用的原因有两个：
   * 1. iOS 上创建 CBCentralManager 会立刻弹权限框，一进 App 就弹很唐突
   * 2. 原生模块异常时不能连累启动流程，App 必须能进去看相册和香水
   */
  ensureDevice: () => void

  startScan: () => Promise<void>
  stopScan: () => Promise<void>
  connectDevice: (deviceId: string) => Promise<void>
  disconnectDevice: () => Promise<void>

  sprayFamily: (family: ScentFamily) => Promise<boolean>
  sprayRecipe: (recipe: ScentRecipe) => Promise<boolean>
  replayRecipe: (recipe: ScentRecipe) => Promise<boolean>
  spraySlot: (slot: Slot, label: string) => Promise<boolean>
  stopSpray: () => Promise<void>
  queryStatus: () => Promise<void>
  pingDevice: () => Promise<void>
  /** 调试页用：直接发一行原始指令 */
  sendRawCommand: (line: string) => Promise<void>

  clearBleLog: () => void

  /** 内部用：进入 pending，返回 false 表示当前不能喷（忙碌中） */
  beginSpray: (label: string) => boolean
  /** 内部用：处理一次喷香请求的结果 */
  handleSprayOutcome: (outcome: SprayOutcome) => boolean
  /** 内部用：结束当前会话 */
  endSpray: (message?: string) => void
}

export const createDeviceSlice: StateCreator<Store, [], [], DeviceSlice> = (set, get) => ({
  device: mockDevice,
  connection: {
    status: 'disconnected',
    summary: '未连接设备',
    deviceId: null,
    deviceName: null,
  },
  bleInitialized: false,
  discovered: [],
  lastCommandMessage: '连接设备后可直接喷香',
  bleLog: [],
  transportKind: 'mock',
  lastDeviceId: readString(StorageKey.lastDeviceId),
  firmware: null,
  spray: IDLE_SESSION,
  sprayRemainSec: 0,

  initDevice: () => {
    // 启动时什么都不做。蓝牙等用户真正需要时再初始化，见 ensureDevice。
    return () => {
      clearSprayTimers()
      teardownBle()
    }
  },

  ensureDevice: () => {
    if (get().bleInitialized) return

    let service: ReturnType<typeof getDeviceService>
    try {
      service = getDeviceService()
    } catch (error) {
      // 原生模块不可用（缺 dev build、模块没链接等）。
      // 不能让它连累整个 App —— 其余功能照常可用。
      console.warn('[ble] 初始化失败，蓝牙功能不可用', error)
      set({
        bleInitialized: true,
        connection: {
          status: 'unsupported',
          summary: '蓝牙不可用（当前运行环境不支持），其余功能不受影响',
          deviceId: null,
          deviceName: null,
        },
      })
      return
    }

    set({
      bleInitialized: true,
      transportKind: service.transportKind,
      connection: service.getState(),
    })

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

        // 断开时必须清掉喷香会话，否则按钮会一直锁着
        if (connection.status !== 'ready' && get().spray.phase !== 'idle') {
          get().endSpray('设备已断开，喷香中断')
        }

        if (connection.status === 'ready' && connection.deviceId) {
          writeString(StorageKey.lastDeviceId, connection.deviceId)
          set({ lastDeviceId: connection.deviceId })
        }
      }),

      service.onDevicesChange((discovered) => set({ discovered })),

      service.onMessage((message) => {
        set({ lastCommandMessage: describeDeviceMessage(message) })

        switch (message.kind) {
          case 'ready':
            set((state) => ({
              firmware: message.firmware,
              device: { ...state.device, firmwareVersion: message.firmware },
            }))
            break

          case 'ack': {
            // 设备确认开喷。以它回报的时长为准，不用本地假设值。
            if (ackTimer) clearTimeout(ackTimer)
            ackTimer = null

            const endsAt = Date.now() + message.durationMs
            set((state) => ({
              spray: {
                phase: 'spraying',
                slot: message.slot,
                label: state.spray.label || `${message.slot} 号`,
                durationMs: message.durationMs,
                endsAt,
              },
              sprayRemainSec: Math.ceil(message.durationMs / 1000),
            }))
            haptic.success()
            get().consumeForSlot(message.slot)

            if (tickTimer) clearInterval(tickTimer)
            tickTimer = setInterval(() => {
              const remain = Math.max(0, get().spray.endsAt - Date.now())
              set({ sprayRemainSec: Math.ceil(remain / 1000) })
            }, 200)

            // 固件可能没实现 DONE，本地兜底解锁，否则按钮永远点不动
            if (doneTimer) clearTimeout(doneTimer)
            doneTimer = setTimeout(() => {
              if (get().spray.phase === 'spraying') {
                get().endSpray('喷香应已结束（设备未回报完成）')
              }
            }, message.durationMs + DONE_GRACE_MS)
            break
          }

          case 'done':
            get().endSpray('喷香完成')
            break

          case 'busy':
            // 设备忙说明这次没喷成，会话退回 idle
            haptic.warning()
            get().endSpray()
            break

          case 'error':
            haptic.error()
            get().endSpray()
            break

          case 'status':
            // 设备主动纠正状态：它说在喷，我们就同步倒计时
            if (message.spraying && message.slot && message.remainMs > 0) {
              set({
                spray: {
                  phase: 'spraying',
                  slot: message.slot,
                  label: `${message.slot} 号`,
                  durationMs: message.remainMs,
                  endsAt: Date.now() + message.remainMs,
                },
                sprayRemainSec: Math.ceil(message.remainMs / 1000),
              })
            } else if (get().spray.phase !== 'idle') {
              get().endSpray()
            }
            break

          default:
            break
        }
      }),

      service.onLog((entry) => {
        set((state) => ({ bleLog: [entry, ...state.bleLog].slice(0, LOG_LIMIT) }))
      }),
    ]

    bleUnsubs = unsubs
    // 图片通道跟着一起接上
    get().initPhoto()
  },

  startScan: async () => {
    get().ensureDevice()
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
    get().endSpray()
    set({ lastCommandMessage: '连接设备后可直接喷香' })
  },

  sprayFamily: async (family) => {
    get().ensureDevice()
    if (!get().beginSpray(family)) return false
    return get().handleSprayOutcome(await getDeviceService().sprayFamily(family, 'quick'))
  },

  sprayRecipe: async (recipe) => {
    get().ensureDevice()
    if (!get().beginSpray(recipe.name)) return false
    return get().handleSprayOutcome(await getDeviceService().sprayRecipe(recipe, 'recipe'))
  },

  replayRecipe: async (recipe) => {
    get().ensureDevice()
    if (!get().beginSpray(recipe.name)) return false
    return get().handleSprayOutcome(await getDeviceService().sprayRecipe(recipe, 'replay'))
  },

  spraySlot: async (slot, label) => {
    get().ensureDevice()
    if (!get().beginSpray(label)) return false
    return get().handleSprayOutcome(
      await getDeviceService().sprayCommand({ slot, label, origin: 'manual' }),
    )
  },

  stopSpray: async () => {
    await getDeviceService().stopSpray()
    get().endSpray('已请求停止喷香')
  },

  queryStatus: async () => {
    await getDeviceService().queryStatus()
  },

  pingDevice: async () => {
    await getDeviceService().ping()
  },

  sendRawCommand: async (line) => {
    get().ensureDevice()
    haptic.light()
    await getDeviceService().sendRaw(line)
  },

  clearBleLog: () => set({ bleLog: [] }),

  beginSpray: (label) => {
    if (get().spray.phase !== 'idle') {
      // 本地就挡掉连点，不用等设备回 BUSY，反馈更快
      haptic.warning()
      set({ lastCommandMessage: `正在喷「${get().spray.label}」，请等待结束` })
      return false
    }
    set({ spray: { ...IDLE_SESSION, phase: 'pending', label } })
    return true
  },

  handleSprayOutcome: (outcome) => {
    if (outcome.ok) {
      haptic.medium()
      // 等 ACK。超时说明设备没搭理我们。
      if (ackTimer) clearTimeout(ackTimer)
      ackTimer = setTimeout(() => {
        if (get().spray.phase === 'pending') {
          haptic.error()
          get().endSpray('设备无响应，请检查连接')
        }
      }, ACK_TIMEOUT_MS)
      return true
    }

    haptic.warning()
    clearSprayTimers()
    set({ spray: IDLE_SESSION, sprayRemainSec: 0, lastCommandMessage: outcome.reason })
    return false
  },

  endSpray: (message) => {
    clearSprayTimers()
    set((state) => ({
      spray: IDLE_SESSION,
      sprayRemainSec: 0,
      lastCommandMessage: message ?? state.lastCommandMessage,
    }))
  },
})
