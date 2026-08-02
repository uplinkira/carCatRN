/**
 * 香瓶余量条。对应 Swift 版 Components/Scent/BottleLevel.swift
 *
 * 余量低于 20% 走告警色 —— 这是唯一让用户知道该补货的信号，不能弱化。
 */
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/components/misc/Text'
import { BOTTLE_LOW_THRESHOLD, type BottleSlot } from '@/models'
import { alpha, colors, radius, scentColor, spacing } from '@/theme'

interface Props {
  bottle: BottleSlot
  compact?: boolean
}

export function BottleLevel({ bottle, compact = false }: Props) {
  const low = bottle.level < BOTTLE_LOW_THRESHOLD
  const tint = low ? colors.statusWarning : scentColor(bottle.family)
  const percent = Math.round(bottle.level * 100)

  return (
    <View style={[styles.root, compact && styles.compactRoot]}>
      <View style={[styles.track, compact && styles.compactTrack]}>
        <View
          style={[styles.fill, { height: `${Math.max(percent, 2)}%`, backgroundColor: tint }]}
        />
      </View>

      <View style={styles.labels}>
        <AppText token={compact ? 'captionS' : 'labelS'} color={colors.textSecondary}>
          {bottle.id}
        </AppText>
        <AppText
          token={compact ? 'captionS' : 'labelS'}
          color={low ? colors.statusWarning : colors.textMuted}
        >
          {percent}%
        </AppText>
      </View>

      {!compact && (
        <AppText token="captionS" color={colors.textMuted} numberOfLines={1}>
          {bottle.scentName}
        </AppText>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  compactRoot: { gap: 2 },
  track: {
    width: 26,
    height: 64,
    borderRadius: radius.s,
    backgroundColor: alpha(colors.brandCream, 0.07),
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  compactTrack: { width: 18, height: 36 },
  fill: {
    width: '100%',
    borderRadius: radius.s,
  },
  labels: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
})
