/** 用户。1:1 迁移自 Models/User.swift */
import { z } from 'zod'

import { subscriptionSchema } from './subscription'

export const userSchema = z.object({
  id: z.string(),
  nickname: z.string(),
  avatarName: z.string(),
  totalCards: z.number().int().nonnegative(),
  totalKm: z.number().nonnegative(),
  /** ISO 8601 */
  joinDate: z.string(),
  subscription: subscriptionSchema.nullable(),
})

export type User = z.infer<typeof userSchema>

export const chatMessageSchema = z.object({
  id: z.string(),
  text: z.string(),
  isUser: z.boolean(),
  /** ISO 8601 */
  timestamp: z.string(),
})

export type ChatMessage = z.infer<typeof chatMessageSchema>
