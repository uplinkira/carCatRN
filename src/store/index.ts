/**
 * 全局 store。按域切 slice，组合成一个 zustand store。
 *
 * ⚠️ 组件里必须用 selector 订阅，不要整包取：
 *     const status = useStore(s => s.connection.status)   ✅
 *     const store  = useStore()                            ❌ 任何字段变化都会全量重渲染
 */
import { create } from 'zustand'

import { createCaptureSlice, type CaptureSlice } from './captureSlice'
import { createDeviceSlice, type DeviceSlice } from './deviceSlice'
import { createMemorySlice, type MemorySlice } from './memorySlice'
import { createPhotoSlice, type PhotoSlice } from './photoSlice'
import { createScentSlice, type ScentSlice } from './scentSlice'
import { createUserSlice, type UserSlice } from './userSlice'

export type Store = DeviceSlice & MemorySlice & ScentSlice & UserSlice & CaptureSlice & PhotoSlice

export const useStore = create<Store>()((...args) => ({
  ...createDeviceSlice(...args),
  ...createMemorySlice(...args),
  ...createScentSlice(...args),
  ...createUserSlice(...args),
  ...createCaptureSlice(...args),
  ...createPhotoSlice(...args),
}))

export type { AlbumFilter } from './memorySlice'
