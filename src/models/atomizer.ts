/**
 * 三个雾化器的装载配置。
 *
 * 硬件只有 3 个雾化器，所以 App 同时只能喷 3 种香水。
 * **换香水只改这一张表**，UI、快捷键、相册重放全都从这里推导。
 *
 * 槽位号 1/2/3 直接对应固件的 `SPRAY <slot>`，见 core/ble/protocol.ts。
 */
import type { Slot } from '@/core/ble/protocol'
import { SLOTS } from '@/core/ble/protocol'

import type { ScentFamily } from './scentFamily'

export type { Slot }
export { SLOTS }

export interface Atomizer {
  slot: Slot
  /** 香水商品名 */
  name: string
  /** 所属香调，决定配色与图标 */
  family: ScentFamily
  /** 一句话描述，配对页和香水页用 */
  description: string
}

/**
 * ⚠️ 当前装载的三瓶香水。换香水改这里。
 *
 * 选型理由：三种香调差异要足够大，demo 时用户能闻出区别。
 * 海洋（清冽）/ 柑橘（明亮）/ 木质（沉稳）是行车场景里最典型的三类。
 */
export const ATOMIZERS: readonly Atomizer[] = [
  {
    slot: '1',
    name: '海岸微风',
    family: '海洋',
    description: '夕阳下的海风，带着盐粒与木香',
  },
  {
    slot: '2',
    name: '柠檬森林',
    family: '柑橘',
    description: '柠檬与佛手柑，明亮清醒',
  },
  {
    slot: '3',
    name: '檀木沉香',
    family: '木质',
    description: '檀香与岩兰草，深沉从容',
  },
] as const

const BY_SLOT = new Map<Slot, Atomizer>(ATOMIZERS.map((a) => [a.slot, a]))
const BY_FAMILY = new Map<ScentFamily, Atomizer>(ATOMIZERS.map((a) => [a.family, a]))

export function atomizerBySlot(slot: Slot): Atomizer | undefined {
  return BY_SLOT.get(slot)
}

/** 某个香调是否真的装在机器上 */
export function isLoadedFamily(family: ScentFamily): boolean {
  return BY_FAMILY.has(family)
}

/**
 * 香调 → 槽位。
 *
 * 没装载的香调（比如相册里一张「花香」的老卡片）返回 null，
 * **不做静默回落** —— 让 UI 明确告诉用户「这个香调当前没装」，
 * 比偷偷喷成另一个味道诚实。
 */
export function slotForFamily(family: ScentFamily): Slot | null {
  return BY_FAMILY.get(family)?.slot ?? null
}

export function atomizerForFamily(family: ScentFamily): Atomizer | undefined {
  return BY_FAMILY.get(family)
}
