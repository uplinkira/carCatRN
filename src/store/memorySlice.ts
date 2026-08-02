/** 气味记忆相册状态。 */
import type { StateCreator } from 'zustand'

import type { Memory, ScentFamily } from '@/models'
import { memoryService } from '@/services/memoryService'

import type { Store } from './index'

export type AlbumFilter = ScentFamily | 'all'

export interface MemorySlice {
  memories: Memory[]
  albumFilter: AlbumFilter
  setAlbumFilter: (filter: AlbumFilter) => void
  addMemory: (memory: Memory) => void
  updateMemory: (id: string, patch: Partial<Memory>) => void
  removeMemory: (id: string) => void
  /** 远程复现：发指令 + 计数 +1。返回是否成功发出。 */
  replayMemory: (id: string) => Promise<boolean>
}

export const createMemorySlice: StateCreator<Store, [], [], MemorySlice> = (set, get) => ({
  memories: memoryService.list(),
  albumFilter: 'all',

  setAlbumFilter: (albumFilter) => set({ albumFilter }),

  addMemory: (memory) => set({ memories: memoryService.add(memory) }),

  updateMemory: (id, patch) => set({ memories: memoryService.update(id, patch) }),

  removeMemory: (id) => set({ memories: memoryService.remove(id) }),

  replayMemory: async (id) => {
    const memory = get().memories.find((m) => m.id === id)
    if (!memory) return false

    // 关键：按这张卡片自己的香方发指令。
    // Swift 版这里写死发 "1"，导致所有卡片重放出来的都是同一个香。
    const ok = await get().replayRecipe(memory.recipe)
    if (ok) set({ memories: memoryService.markReplayed(id) })
    return ok
  },
})
