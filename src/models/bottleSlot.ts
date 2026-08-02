/** 香瓶槽位。1:1 迁移自 Models/BottleSlot.swift */
import { z } from 'zod'

import { SLOTS } from './atomizer'
import { scentFamilySchema } from './scentFamily'

export const bottleSlotSchema = z.object({
  /** '1'~'3'，与固件的雾化器编号一致，见 models/atomizer.ts */
  id: z.enum(SLOTS),
  scentName: z.string(),
  family: scentFamilySchema,
  /** 剩余量 0..1 */
  level: z.number().min(0).max(1),
  /** ISO 8601 字符串，RN 里不存 Date 对象，避免序列化坑 */
  lastUsed: z.string().nullable(),
  totalUses: z.number().int().nonnegative(),
  /** 前调 / 中调 / 后调 */
  notes: z.array(z.string()),
})

export type BottleSlot = z.infer<typeof bottleSlotSchema>

/** 余量低于此值时 UI 走告警色 */
export const BOTTLE_LOW_THRESHOLD = 0.2
