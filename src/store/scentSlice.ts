/** 香水与香方库状态。硬件只有 3 个雾化器，所以只有 3 瓶。 */
import type { StateCreator } from 'zustand'

import type { Slot } from '@/core/ble'
import type { BottleSlot, LibraryScent } from '@/models'
import { scentService } from '@/services/scentService'

import type { Store } from './index'

export interface ScentSlice {
  bottles: BottleSlot[]
  library: LibraryScent[]
  refreshScents: () => void
  /** 喷完一次后扣减对应槽位的余量 */
  consumeForSlot: (slot: Slot) => void
}

export const createScentSlice: StateCreator<Store, [], [], ScentSlice> = (set) => ({
  bottles: scentService.bottles(),
  library: scentService.library(),

  refreshScents: () => set({ bottles: scentService.bottles(), library: scentService.library() }),

  consumeForSlot: (slot) => {
    // ⚠️ 这是本地估算：固定扣 2%。真实余量要等固件上报（协议 v2 §9 的 LEVEL）。
    set({ bottles: scentService.consume(slot) })
  },
})
