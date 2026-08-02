/**
 * 香方库与香瓶业务。
 *
 * ⚠️ 香瓶余量当前来自本地/Mock。真实余量必须由设备上报（P5 协议扩展），
 *    在那之前 UI 上显示的余量只是示意，不要拿它做任何"该补货了"的判断。
 */
import { z } from 'zod'

import { bottleSlotSchema, type BottleSlot, type LibraryScent, type ScentFamily } from '@/models'
import { StorageKey, readJson, writeJson } from '@/core/storage'
import { mockBottles, mockScentLibrary } from '@/mock'

const bottleListSchema = z.array(bottleSlotSchema)

export interface ScentService {
  bottles(): BottleSlot[]
  library(): LibraryScent[]
  recommended(): LibraryScent[]
  byFamily(family: ScentFamily): LibraryScent[]
  /** 喷香后扣减余量。step 默认 2%，只是示意值，真实扣减应由设备上报 */
  consume(bottleId: string, step?: number): BottleSlot[]
}

export const scentService: ScentService = {
  bottles() {
    return readJson(StorageKey.bottles, bottleListSchema, mockBottles)
  },

  library() {
    return mockScentLibrary
  },

  recommended() {
    return mockScentLibrary.filter((s) => s.isRecommended)
  },

  byFamily(family) {
    return mockScentLibrary.filter((s) => s.family === family)
  },

  consume(bottleId, step = 0.02) {
    const next = this.bottles().map((b) =>
      b.id === bottleId
        ? {
            ...b,
            level: Math.max(0, b.level - step),
            totalUses: b.totalUses + 1,
            lastUsed: new Date().toISOString(),
          }
        : b,
    )
    writeJson(StorageKey.bottles, next)
    return next
  },
}
