/**
 * 相册业务。当前是「本地 MMKV + Mock 种子」实现。
 *
 * P6 接后端时新增一个 remote 实现，接口不变 —— 这就是开发原则 §2.2 的收益。
 */
import { z } from 'zod'

import { memorySchema, type Memory } from '@/models'
import { StorageKey, readJson, writeJson } from '@/core/storage'
import { mockMemories } from '@/mock'

const memoryListSchema = z.array(memorySchema)

export interface MemoryService {
  list(): Memory[]
  get(id: string): Memory | undefined
  add(memory: Memory): Memory[]
  update(id: string, patch: Partial<Memory>): Memory[]
  remove(id: string): Memory[]
  /** 重放次数 +1，返回更新后的全量列表 */
  markReplayed(id: string): Memory[]
}

function persist(list: Memory[]): Memory[] {
  writeJson(StorageKey.memories, list)
  return list
}

export const memoryService: MemoryService = {
  list() {
    // 首次启动本地为空，用 Mock 当种子数据 —— 空相册演示效果太差
    return readJson(StorageKey.memories, memoryListSchema, mockMemories)
  },

  get(id) {
    return this.list().find((m) => m.id === id)
  },

  add(memory) {
    return persist([memory, ...this.list()])
  },

  update(id, patch) {
    return persist(this.list().map((m) => (m.id === id ? { ...m, ...patch } : m)))
  },

  remove(id) {
    return persist(this.list().filter((m) => m.id !== id))
  },

  markReplayed(id) {
    return persist(
      this.list().map((m) => (m.id === id ? { ...m, replayCount: m.replayCount + 1 } : m)),
    )
  },
}
