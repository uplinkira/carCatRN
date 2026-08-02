/** 8 大香调。1:1 迁移自 Models/ScentFamily.swift */
import { z } from 'zod'

export const SCENT_FAMILIES = [
  '海洋',
  '柑橘',
  '花香',
  '木质',
  '东方',
  '草本',
  '果香',
  '美食',
] as const

export const scentFamilySchema = z.enum(SCENT_FAMILIES)
export type ScentFamily = z.infer<typeof scentFamilySchema>

export const scentFamilyEmoji: Record<ScentFamily, string> = {
  海洋: '🌊',
  柑橘: '🍋',
  花香: '🌸',
  木质: '🌲',
  东方: '🕌',
  草本: '🌿',
  果香: '🍑',
  美食: '🍰',
}

export const scentFamilyDescription: Record<ScentFamily, string> = {
  海洋: '清凉海风，唤醒自由感',
  柑橘: '明亮活力，阳光气息',
  花香: '浪漫花园，柔情绽放',
  木质: '深沉大地，稳重从容',
  东方: '神秘东方，异域深邃',
  草本: '草本清新，自然呼吸',
  果香: '甜美果园，青春活力',
  美食: '温暖美食，幸福记忆',
}
