/**
 * 喷香指令的类型化表达。
 *
 * 职责：把「业务对象」（香调 / 香方 / 相册卡片）翻译成「打给哪个雾化器」。
 * 线上格式（`SPRAY 1\n`）由 core/ble/protocol.ts 负责，这里不碰。
 *
 * 修掉了 Swift 版的 bug：那边 replayMemory / quickSpray(recipe:) 都写死发 "1"，
 * 导致不管选什么香型喷出来都一样。这里只有一条推导路径：香调 → 槽位。
 */
import { atomizerForFamily, slotForFamily, type Slot } from './atomizer'
import type { ScentFamily } from './scentFamily'
import type { ScentRecipe } from './scentRecipe'

export interface SprayCommand {
  slot: Slot
  /** 给 UI 和日志用的人话，例如「海岸微风」 */
  label: string
  /** 触发来源，只用于日志和调试 */
  origin: 'quick' | 'recipe' | 'replay' | 'capture' | 'manual'
}

export type SprayResolution = { ok: true; command: SprayCommand } | { ok: false; reason: string }

function unavailable(family: ScentFamily): SprayResolution {
  return { ok: false, reason: `机器上没有装「${family}」香水，无法喷这个香调` }
}

/** 首页快捷键：直接按香调喷 */
export function resolveByFamily(
  family: ScentFamily,
  origin: SprayCommand['origin'] = 'quick',
): SprayResolution {
  const slot = slotForFamily(family)
  if (!slot) return unavailable(family)
  const name = atomizerForFamily(family)?.name ?? family
  return { ok: true, command: { slot, label: name, origin } }
}

/**
 * 按香方喷：用香方自己的香调去找槽位。
 *
 * 相册里的老卡片可能是没装载的香调（比如「花香」），
 * 那就明确报「装不了」，**不做静默回落喷成别的味道**——
 * 偷偷换个香比直接说做不到更糟。
 */
export function resolveByRecipe(
  recipe: ScentRecipe,
  origin: SprayCommand['origin'] = 'recipe',
): SprayResolution {
  const slot = slotForFamily(recipe.family)
  if (!slot) return unavailable(recipe.family)
  return { ok: true, command: { slot, label: recipe.name, origin } }
}

/** 调试页直接指定槽位 */
export function commandForSlot(slot: Slot, label: string): SprayCommand {
  return { slot, label, origin: 'manual' }
}
