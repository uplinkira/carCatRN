/** 设计令牌 · 间距。1:1 迁移自 AromaAlbum/Theme/Spacing.swift */
export const spacing = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const

export type SpacingToken = keyof typeof spacing
