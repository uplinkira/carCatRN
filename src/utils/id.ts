/**
 * 轻量 ID 生成。
 *
 * 不引 uuid / nanoid：它们在 RN 上需要 crypto polyfill，为一个 ID 生成器
 * 加一层 polyfill 不划算。这里的碰撞概率对本地相册规模完全够用。
 */
export function makeId(prefix = 'id'): string {
  const time = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 10)
  return `${prefix}_${time}${rand}`
}
