/** 玻璃卡片。对应 Swift 版 Components/Cards/GlassCard.swift */
import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { alpha, colors, radius, shadows, spacing } from '@/theme'

interface Props {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  padded?: boolean
}

export function GlassCard({ children, style, padded = true }: Props) {
  return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgGlass,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.08),
    overflow: 'hidden',
    ...shadows.cardFloat,
  },
  padded: {
    padding: spacing.l,
  },
})
