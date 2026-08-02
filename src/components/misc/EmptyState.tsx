/** 空态。对应 Swift 版 Components/Misc/EmptyStateView.swift */
import { Ionicons } from '@expo/vector-icons'
import type { ComponentProps } from 'react'
import { StyleSheet, View } from 'react-native'

import { BrandButton } from '@/components/buttons/BrandButton'
import { AppText } from '@/components/misc/Text'
import { colors, spacing } from '@/theme'

interface Props {
  icon?: ComponentProps<typeof Ionicons>['name']
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  description,
  actionLabel,
  onAction,
}: Props) {
  return (
    <View style={styles.root}>
      <Ionicons name={icon} size={44} color={colors.textMuted} />
      <AppText token="displayM" color={colors.textSecondary} style={styles.center}>
        {title}
      </AppText>
      {description && (
        <AppText token="bodyS" color={colors.textMuted} style={styles.center}>
          {description}
        </AppText>
      )}
      {actionLabel && onAction && (
        <BrandButton label={actionLabel} onPress={onAction} variant="ghost" style={styles.action} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.m,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
  },
  center: { textAlign: 'center' },
  action: { marginTop: spacing.s },
})
