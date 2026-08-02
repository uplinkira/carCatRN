/** 香方。1:1 迁移自 Models/ScentRecipe.swift */
import { z } from 'zod'

import { scentFamilySchema } from './scentFamily'

export const scentRecipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  family: scentFamilySchema,
  topNotes: z.array(z.string()),
  middleNotes: z.array(z.string()),
  baseNotes: z.array(z.string()),
  /** 0..1 */
  intensity: z.number().min(0).max(1),
  durationMinutes: z.number().int().positive(),
  /** bottleId('A'~'D') → ratio 0..1 */
  bottleRatios: z.record(z.string(), z.number().min(0).max(1)),
})

export type ScentRecipe = z.infer<typeof scentRecipeSchema>

/** 香方库条目（对应 Swift 的 LibraryScent） */
export const libraryScentSchema = z.object({
  id: z.string(),
  name: z.string(),
  family: scentFamilySchema,
  description: z.string(),
  season: z.string(),
  isRecommended: z.boolean(),
})

export type LibraryScent = z.infer<typeof libraryScentSchema>
