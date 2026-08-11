/**
 * 设备拍照状态。
 *
 * 把 PhotoReceiver（纯粹的拼装状态机）接到 store 和文件系统上：
 * - 传输层的图片控制消息和二进制块 → 喂给 receiver
 * - receiver 的进度 → store，驱动 UI
 * - receiver 拼完的字节 → 写成 jpg 文件，UI 直接用 file:// 显示
 */
import { fromByteArray } from 'base64-js'
import * as FileSystem from 'expo-file-system'
import type { StateCreator } from 'zustand'

import { getTransport } from '@/core/ble'
import {
  IDLE_PHOTO_PROGRESS,
  PhotoReceiver,
  type PhotoProgress,
  type PhotoResult,
} from '@/core/ble/photoReceiver'
import { buildPhoto, describeImgError, type PhotoPreset } from '@/core/ble/photoProtocol'
import { haptic } from '@/theme'
import { makeId } from '@/utils/id'

import type { Store } from './index'

/** receiver 是有内部定时器的长生命周期对象，不适合放进 store 状态里 */
let receiver: PhotoReceiver | null = null
let unsubs: (() => void)[] = []

export interface PhotoSlice {
  photo: PhotoProgress
  /** 最近一张收到的照片，file:// 路径 */
  photoUri: string | null
  /** 固件是否提供了图片特征 */
  photoSupported: boolean

  /** 由 deviceSlice.ensureDevice 调用，把 receiver 接到传输层 */
  initPhoto: () => void
  requestPhoto: (preset: PhotoPreset) => Promise<void>
  cancelPhoto: () => void
  clearPhoto: () => void
}

export const createPhotoSlice: StateCreator<Store, [], [], PhotoSlice> = (set, get) => ({
  photo: IDLE_PHOTO_PROGRESS,
  photoUri: null,
  photoSupported: false,

  initPhoto: () => {
    if (receiver) return

    const transport = getTransport()

    receiver = new PhotoReceiver({
      sendLine: (line) => void transport.sendRaw(line),
      onProgress: (photo) => set({ photo }),
      onComplete: (result) => {
        haptic.success()
        void savePhoto(result).then((uri) => {
          if (uri) set({ photoUri: uri })
        })
      },
      onFailed: () => haptic.error(),
      log: (text) => console.warn('[photo]', text),
    })

    unsubs = [
      transport.onPhotoMessage((msg) => {
        if (msg.kind === 'imgError') {
          set((s) => ({ photo: { ...s.photo, message: describeImgError(msg.code) } }))
        }
        receiver?.handleControl(msg)
      }),
      transport.onImgChunk((chunk) => receiver?.handleChunk(chunk)),
      transport.onConnectionChange((state) => {
        // 断开时把状态收干净，否则进度条会永远停在中间
        if (state.status !== 'ready') {
          set({ photoSupported: false })
          if (get().photo.phase !== 'idle') receiver?.abort('设备已断开')
        } else {
          set({ photoSupported: transport.supportsPhoto() })
        }
      }),
    ]
  },

  requestPhoto: async (preset) => {
    get().ensureDevice()

    const transport = getTransport()
    if (transport.getState().status !== 'ready') {
      set({ photo: { ...IDLE_PHOTO_PROGRESS, phase: 'failed', message: '请先连接 HaQimi 设备' } })
      haptic.warning()
      return
    }
    if (!transport.supportsPhoto()) {
      set({
        photo: {
          ...IDLE_PHOTO_PROGRESS,
          phase: 'failed',
          message: '当前固件不支持拍照（未提供图片特征）',
        },
      })
      haptic.warning()
      return
    }

    haptic.medium()
    set({ photoUri: null })
    receiver?.requested(preset)
    await transport.sendRaw(buildPhoto(preset))
  },

  cancelPhoto: () => receiver?.abort(),

  clearPhoto: () => set({ photo: IDLE_PHOTO_PROGRESS, photoUri: null }),
})

/**
 * 落盘。
 *
 * expo-file-system 能直接写 base64，所以拼好的字节转一次 base64 就行，
 * 不用手工处理二进制文件写入。
 */
async function savePhoto(result: PhotoResult): Promise<string | null> {
  try {
    const dir = `${FileSystem.cacheDirectory}photos`
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {})
    const uri = `${dir}/${makeId('photo')}.jpg`
    await FileSystem.writeAsStringAsync(uri, fromByteArray(result.bytes), {
      encoding: FileSystem.EncodingType.Base64,
    })
    return uri
  } catch (error) {
    console.warn('[photo] 保存失败', error)
    return null
  }
}

/** 供 deviceSlice 的清理逻辑调用 */
export function teardownPhoto(): void {
  unsubs.forEach((off) => off())
  unsubs = []
  receiver?.destroy()
  receiver = null
}
