/** 设计令牌 · 圆角。1:1 迁移自 AromaAlbum/Theme/Radius.swift */
export const radius = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const

export type RadiusToken = keyof typeof radius
