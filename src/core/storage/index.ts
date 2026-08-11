/**
 * 本地持久化 · iOS / Android 实现（MMKV）。
 *
 * MMKV 同步读写，比 AsyncStorage 快一个量级，store 初始化时能直接同步取，
 * 不用在每个读取点写 await。
 *
 * ⚠️ MMKV 3.x 是 Nitro 原生模块，**没有 web 实现**。
 *    web 走同目录的 index.web.ts（localStorage），Metro 按平台自动选。
 *    两个文件的导出必须完全一致，改一个就要改另一个。
 *
 * 所有读取都过 zod 校验：本地数据可能来自旧版本 App，格式对不上时
 * 宁可回落到默认值，也不要让脏数据渗进 store 引发难查的崩溃。
 */
import { MMKV } from 'react-native-mmkv'
import type { z } from 'zod'

export { StorageKey } from './keys'

/**
 * ⚠️ 这行在模块加载期执行，抛异常会让整个 store 建不起来 → 白屏。
 * MMKV 是原生模块，Expo Go 或链接异常时会失败，所以必须兜住。
 * 兜不住时退化为内存存储：这次会话内能用，重启丢失，但 App 起得来。
 */
let mmkv: Pick<MMKV, 'getString' | 'getBoolean' | 'set' | 'delete'>
try {
  mmkv = new MMKV({ id: 'haqimi' })
} catch (error) {
  console.warn('[storage] MMKV 不可用，退化为内存存储（重启后数据丢失）', error)
  const memory = new Map<string, string | boolean>()
  mmkv = {
    getString: (k: string) => memory.get(k) as string | undefined,
    getBoolean: (k: string) => memory.get(k) as boolean | undefined,
    set: (k: string, v: string | boolean | number | Uint8Array) =>
      void memory.set(k, v as string | boolean),
    delete: (k: string) => void memory.delete(k),
  } as typeof mmkv
}

export function readJson<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  const raw = mmkv.getString(key)
  if (!raw) return fallback
  try {
    const parsed = schema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : fallback
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    mmkv.set(key, JSON.stringify(value))
  } catch (error) {
    console.warn(`[storage] 写入 ${key} 失败`, error)
  }
}

export function readString(key: string): string | null {
  return mmkv.getString(key) ?? null
}

export function writeString(key: string, value: string | null): void {
  if (value === null) mmkv.delete(key)
  else mmkv.set(key, value)
}

export function readBool(key: string, fallback = false): boolean {
  return mmkv.getBoolean(key) ?? fallback
}

export function writeBool(key: string, value: boolean): void {
  mmkv.set(key, value)
}
