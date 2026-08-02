/** Mock 香瓶。1:1 迁移自 Mock/MockBottles.swift，文案一字不改。 */
import type { BottleSlot } from '@/models'

export const mockBottles: BottleSlot[] = [
  {
    id: 'A',
    scentName: '海岸微风',
    family: '海洋',
    level: 0.72,
    lastUsed: new Date().toISOString(),
    totalUses: 38,
    notes: ['海盐', '雪松', '琥珀'],
  },
  {
    id: 'B',
    scentName: '柠檬森林',
    family: '柑橘',
    level: 0.55,
    lastUsed: new Date().toISOString(),
    totalUses: 24,
    notes: ['柠檬', '佛手柑', '白麝香'],
  },
  {
    id: 'C',
    scentName: '玫瑰晨露',
    family: '花香',
    level: 0.18,
    lastUsed: new Date().toISOString(),
    totalUses: 61,
    notes: ['玫瑰', '牡丹', '广藿香'],
  },
  {
    id: 'D',
    scentName: '檀木沉香',
    family: '木质',
    level: 0.89,
    lastUsed: new Date().toISOString(),
    totalUses: 12,
    notes: ['檀香', '雪松', '岩兰草'],
  },
]
