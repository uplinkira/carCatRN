/**
 * Mock 香水。硬件只有 3 个雾化器，所以只有 3 瓶。
 *
 * 名称与香调必须和 models/atomizer.ts 的 ATOMIZERS 保持一致——
 * 那张表是装载配置的真源，这里只补余量、用量这些运行时数据。
 *
 * ⚠️ 余量目前是本地估算值，真实余量要等固件上报（协议 v2 §9 的 LEVEL）。
 */
import type { BottleSlot } from '@/models'

export const mockBottles: BottleSlot[] = [
  {
    id: '1',
    scentName: '海岸微风',
    family: '海洋',
    level: 0.72,
    lastUsed: new Date().toISOString(),
    totalUses: 38,
    notes: ['海盐', '雪松', '琥珀'],
  },
  {
    id: '2',
    scentName: '柠檬森林',
    family: '柑橘',
    level: 0.55,
    lastUsed: new Date().toISOString(),
    totalUses: 24,
    notes: ['柠檬', '佛手柑', '白麝香'],
  },
  {
    // 刻意留一瓶低余量，用来演示补货告警（阈值 20%）
    id: '3',
    scentName: '檀木沉香',
    family: '木质',
    level: 0.18,
    lastUsed: new Date().toISOString(),
    totalUses: 61,
    notes: ['檀香', '雪松', '岩兰草'],
  },
]
