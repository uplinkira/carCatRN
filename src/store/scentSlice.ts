/** 香瓶与香方库状态。 */
import type { StateCreator } from 'zustand'

import type { BottleSlot, LibraryScent, ScentRecipe } from '@/models'
import { scentService } from '@/services/scentService'

import type { Store } from './index'

export interface ScentSlice {
  bottles: BottleSlot[]
  library: LibraryScent[]
  refreshScents: () => void
  /** 按香方的 bottleRatios 扣减各瓶余量 */
  consumeForRecipe: (recipe: ScentRecipe) => void
}

export const createScentSlice: StateCreator<Store, [], [], ScentSlice> = (set) => ({
  bottles: scentService.bottles(),
  library: scentService.library(),

  refreshScents: () => set({ bottles: scentService.bottles(), library: scentService.library() }),

  consumeForRecipe: (recipe) => {
    let bottles = scentService.bottles()
    for (const [bottleId, ratio] of Object.entries(recipe.bottleRatios)) {
      // 按配比扣减：占比越高的瓶子消耗越快
      bottles = scentService.consume(bottleId, 0.02 * ratio)
    }
    set({ bottles })
  },
})
