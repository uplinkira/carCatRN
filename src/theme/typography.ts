/**
 * 设计令牌 · 字体
 * 1:1 迁移自 AromaAlbum/Theme/Font+Typography.swift
 *
 * 不引自定义字体：iOS 用 SF Pro / PingFang SC，Android 用 Roboto / Noto Sans CJK，
 * 都是系统默认，零配置且中文表现稳定。
 */
import { Platform, type TextStyle } from 'react-native'

const monoFamily = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
})

type Token = Pick<TextStyle, 'fontSize' | 'fontWeight' | 'lineHeight' | 'fontFamily'>

export const typography = {
  // Display
  displayXL: { fontSize: 36, fontWeight: '700', lineHeight: 44 },
  displayL: { fontSize: 28, fontWeight: '700', lineHeight: 36 },
  displayM: { fontSize: 22, fontWeight: '600', lineHeight: 30 },

  // Body
  bodyL: { fontSize: 17, fontWeight: '400', lineHeight: 25 },
  bodyM: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  bodyS: { fontSize: 13, fontWeight: '400', lineHeight: 19 },

  // Label
  labelL: { fontSize: 15, fontWeight: '500', lineHeight: 20 },
  labelM: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  labelS: { fontSize: 11, fontWeight: '500', lineHeight: 15 },

  // Caption
  captionM: { fontSize: 12, fontWeight: '400', lineHeight: 17 },
  captionS: { fontSize: 10, fontWeight: '400', lineHeight: 14 },

  // Mono —— BLE 调试页的原始报文用
  monoM: { fontSize: 14, fontWeight: '400', lineHeight: 20, fontFamily: monoFamily },
  monoS: { fontSize: 11, fontWeight: '400', lineHeight: 16, fontFamily: monoFamily },
} satisfies Record<string, Token>

export type TypographyToken = keyof typeof typography
