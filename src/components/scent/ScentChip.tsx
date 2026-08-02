/** 香调标签。对应 Swift 版 Components/Scent/ScentChip.swift */
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/misc/Text'
import { scentFamilyEmoji, type ScentFamily } from '@/models'
import { alpha, colors, haptic, radius, scentColor, spacing } from '@/theme'

interface Props {
  family: ScentFamily
  selected?: boolean
  onPress?: () => void
  showEmoji?: boolean
}

export function ScentChip({ family, selected = false, onPress, showEmoji = true }: Props) {
  const tint = scentColor(family)
  const body = (
    <View
      style={[
        styles.chip,
        {
          borderColor: alpha(tint, selected ? 0.9 : 0.4),
          backgroundColor: alpha(tint, selected ? 0.24 : 0.12),
        },
      ]}
    >
      {showEmoji && <AppText token="captionM">{scentFamilyEmoji[family]}</AppText>}
      <AppText token="labelM" color={selected ? colors.textPrimary : tint}>
        {family}
      </AppText>
    </View>
  )

  if (!onPress) return body

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptic.selection()
        onPress()
      }}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {body}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.s - 2,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.7 },
})
