/**
 * 本地持久化 · Web 实现（localStorage）。
 *
 * 导出签名必须与 index.ts 完全一致 —— Metro 按平台二选一，
 * 上层代码不知道自己拿到的是哪个。改一边就要改另一边。
 *
 * 与 MMKV 的差异（可以接受，但要知道）：
 * - localStorage 每个域名约 5MB，相册照片不能往里塞（只存元数据）
 * - 隐私模式下写入可能直接抛异常，所以每个写操作都包了 try
 * - 同步 API，但底层是磁盘，量大时会阻塞主线程；当前数据量无所谓
 */
import type { z } from 'zod'

export { StorageKey } from './keys'

const PREFIX = 'haqimi:'

function safeGet(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(PREFIX + key) ?? null
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(PREFIX + key, value)
  } catch (error) {
    console.warn(`[storage] 写入 ${key} 失败（可能是隐私模式或超出配额）`, error)
  }
}

export function readJson<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  const raw = safeGet(key)
  if (!raw) return fallback
  try {
    const parsed = schema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : fallback
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): void {
  safeSet(key, JSON.stringify(value))
}

export function readString(key: string): string | null {
  return safeGet(key)
}

export function writeString(key: string, value: string | null): void {
  if (value === null) {
    try {
      globalThis.localStorage?.removeItem(PREFIX + key)
    } catch {
      /* 忽略 */
    }
    return
  }
  safeSet(key, value)
}

export function readBool(key: string, fallback = false): boolean {
  const raw = safeGet(key)
  if (raw === null) return fallback
  return raw === 'true'
}

export function writeBool(key: string, value: boolean): void {
  safeSet(key, String(value))
}
