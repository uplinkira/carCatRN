/** 情绪标签。1:1 迁移自 Models/EmotionTag.swift */
import { z } from 'zod'

export const EMOTION_TAGS = [
  '平静',
  '愉悦',
  '浪漫',
  '怀旧',
  '活力',
  '忧郁',
  '安详',
  '探险',
] as const

export const emotionTagSchema = z.enum(EMOTION_TAGS)
export type EmotionTag = z.infer<typeof emotionTagSchema>

export const emotionEmoji: Record<EmotionTag, string> = {
  平静: '😌',
  愉悦: '😄',
  浪漫: '💕',
  怀旧: '🌅',
  活力: '⚡',
  忧郁: '🌧',
  安详: '🍃',
  探险: '🗺',
}
