/** 气味记忆卡片。1:1 迁移自 Models/Memory.swift */
import { z } from 'zod'

import { emotionTagSchema } from './emotionTag'
import { sceneTypeSchema } from './sceneType'
import { scentRecipeSchema } from './scentRecipe'

export const coordinateSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
})

export type Coordinate = z.infer<typeof coordinateSchema>

export const memorySchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  /** ISO 8601 */
  date: z.string(),
  recipe: scentRecipeSchema,
  emotion: emotionTagSchema,
  sceneType: sceneTypeSchema,
  locationName: z.string(),
  coordinate: coordinateSchema.nullable(),
  /** 'Hero/Sunset' | 'Hero/Sky' 或本地照片 uri */
  imageName: z.string(),
  isLivePhoto: z.boolean(),
  kmDriven: z.number().nonnegative(),
  replayCount: z.number().int().nonnegative(),
})

export type Memory = z.infer<typeof memorySchema>
