/**
 * 喷香指令的类型化表达。
 *
 * 修掉 Swift 版的 bug：AppState.replayMemory / quickSpray(recipe:) 都写死发 "1"，
 * 导致"从相册重放"和"从香方库喷香"不管选什么香型，发出去的指令都一样。
 * 这里统一由香调（ScentFamily）推导指令码，只有一条推导路径。
 *
 * ⚠️ 指令码的具体数值属于 BLE 协议，真源在 core/ble/protocol.ts。
 *    这个文件只负责"业务对象 → 指令"的映射，不定义线上格式。
 */
import type { ScentFamily } from './scentFamily'
import type { ScentRecipe } from './scentRecipe'

/** 指令码。与固件约定的单字符 ASCII，见 docs/plan/ble_protocol.md */
export type SprayCommandCode = '2' | '5' | '6' | '7'

export interface SprayCommand {
  code: SprayCommandCode
  /** 给 UI 用的人话，例如「海洋」 */
  label: string
  /** 触发来源，只用于日志和调试 */
  origin: 'quick' | 'recipe' | 'replay'
}

/**
 * 香调 → 指令码。
 * 目前固件只实现了 4 路泵，其余香调回落到最接近的一路。
 * 固件扩展到 8 路后，这张表和 protocol.ts 里的 SPRAY_CODES 一起改。
 */
const FAMILY_TO_CODE: Record<ScentFamily, SprayCommandCode> = {
  海洋: '5',
  柑橘: '6',
  花香: '7',
  木质: '2',
  // —— 以下 4 路固件暂未实现，回落 ——
  东方: '2', // 回落到木质
  草本: '7', // 回落到花香
  果香: '6', // 回落到柑橘
  美食: '6', // 回落到柑橘
}

/** 固件已实现真实泵路的香调；其余是回落，UI 上要提示 */
export const NATIVE_FAMILIES: readonly ScentFamily[] = ['海洋', '柑橘', '花香', '木质']

export function isNativeFamily(family: ScentFamily): boolean {
  return NATIVE_FAMILIES.includes(family)
}

/** 首页 4 个快捷按钮 */
export function commandForFamily(
  family: ScentFamily,
  origin: SprayCommand['origin'] = 'quick',
): SprayCommand {
  return { code: FAMILY_TO_CODE[family], label: family, origin }
}

/** 从香方喷香 —— 按香方自己的香调选指令，不再写死 */
export function commandForRecipe(
  recipe: ScentRecipe,
  origin: SprayCommand['origin'] = 'recipe',
): SprayCommand {
  return { code: FAMILY_TO_CODE[recipe.family], label: recipe.name, origin }
}
