/**
 * 设计令牌 · 颜色
 * 1:1 迁移自 AromaAlbum/Theme/Color+Brand.swift 与 Color+Scent.swift
 *
 * ⚠️ 代码里出现裸的 '#RRGGBB' 视为 bug，一律从这里取。
 */

export const colors = {
  // 背景
  bgDeep: '#0A0A0F', // 最深背景
  bgCard: '#13131A', // 卡片底
  bgGlass: '#1C1C28', // 玻璃层
  bgGlassDim: '#0F0F18',

  // 品牌
  brandGold: '#D4A853', // 主金色
  brandAmber: '#E8C17A', // 浅金
  brandCream: '#F5ECD7', // 奶油白
  brandGoldDeep: '#A8743A', // 金色渐变末端

  // 文字
  textPrimary: '#F0EBE1',
  textSecondary: '#9B9487',
  textMuted: '#5C5650',

  // 状态
  statusOnline: '#4ADE80',
  statusWarning: '#FBBF24',
  statusError: '#F87171',

  // 通用
  divider: 'rgba(240, 235, 225, 0.08)',
  overlay: 'rgba(10, 10, 15, 0.72)',
  transparent: 'transparent',
} as const

/** 香调色板，key 与 ScentFamily 的中文值一一对应 */
export const scentColors = {
  海洋: '#3B82C4', // Aquatic
  柑橘: '#F59E42', // Citrus
  花香: '#E879A8', // Floral
  木质: '#8B6B3D', // Woody
  东方: '#9B59B6', // Oriental
  草本: '#6DB89A', // Aromatic
  果香: '#FF6B6B', // Fruity
  美食: '#E8A87C', // Gourmand
} as const

export type ScentColorKey = keyof typeof scentColors

const scentAliases: Record<string, ScentColorKey> = {
  Aquatic: '海洋',
  Citrus: '柑橘',
  Floral: '花香',
  Woody: '木质',
  Oriental: '东方',
  Aromatic: '草本',
  Fruity: '果香',
  Gourmand: '美食',
}

/** 香调名 → 颜色。未知香调回落到品牌金，对应 Swift 版 String.scentColor */
export function scentColor(name: string): string {
  if (name in scentColors) return scentColors[name as ScentColorKey]
  const alias = scentAliases[name]
  if (alias) return scentColors[alias]
  return colors.brandGold
}

/** 渐变，配 expo-linear-gradient 或 Skia 使用 */
export const gradients = {
  gold: [colors.brandGold, colors.brandGoldDeep] as const,
  night: [colors.bgDeep, '#1A1525'] as const,
  card: ['rgba(28, 28, 40, 0.9)', 'rgba(15, 15, 24, 0.95)'] as const,
} as const

/** 给颜色加透明度：alpha('#D4A853', 0.4) → 'rgba(212, 168, 83, 0.4)' */
export function alpha(hex: string, opacity: number): string {
  const normalized = hex.replace('#', '')
  if (normalized.length !== 6) return hex
  const r = parseInt(normalized.slice(0, 2), 16)
  const g = parseInt(normalized.slice(2, 4), 16)
  const b = parseInt(normalized.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}
