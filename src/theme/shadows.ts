/**
 * 设计令牌 · 阴影。1:1 迁移自 AromaAlbum/Theme/Shadow+Style.swift
 *
 * RN 的阴影是平台分裂的：iOS 用 shadow*，Android 只认 elevation 且不支持彩色阴影。
 * 所以 goldGlow 在 Android 上会退化成普通抬升 —— 这是平台限制，不是 bug。
 */
import { Platform, type ViewStyle } from 'react-native'

import { alpha, colors } from './colors'

function make(
  color: string,
  radius: number,
  y: number,
  opacity: number,
  elevation: number,
): ViewStyle {
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: y },
      shadowRadius: radius,
      shadowOpacity: opacity,
    },
    android: { elevation },
    default: {},
  })
}

export const shadows = {
  /** 卡片浮起 */
  cardFloat: make('#000000', 20, 8, 0.5, 8),
  /** 金色辉光，用于强调按钮（Android 无彩色阴影，退化为 elevation） */
  goldGlow: make(alpha(colors.brandGold, 1), 16, 0, 0.4, 6),
  /** 轻微抬升 */
  subtle: make('#000000', 8, 4, 0.3, 3),
} as const

export type ShadowToken = keyof typeof shadows
