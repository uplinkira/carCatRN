/** 主按钮。对应 Swift 版 Components/Buttons/BrandButton.swift */
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

import { AppText } from '@/components/misc/Text'
import { alpha, colors, haptic, radius, shadows, spacing } from '@/theme'

interface Props {
  label: string
  onPress: () => void
  disabled?: boolean
  loading?: boolean
  variant?: 'solid' | 'ghost'
  style?: StyleProp<ViewStyle>
}

export function BrandButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = 'solid',
  style,
}: Props) {
  const inactive = disabled || loading
  const solid = variant === 'solid'

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive }}
      disabled={inactive}
      onPress={() => {
        haptic.light()
        onPress()
      }}
      style={({ pressed }) => [
        styles.base,
        solid ? styles.solid : styles.ghost,
        pressed && !inactive && styles.pressed,
        inactive && styles.disabled,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading && (
          <ActivityIndicator size="small" color={solid ? colors.bgDeep : colors.brandGold} />
        )}
        <AppText token="labelL" color={solid ? colors.bgDeep : colors.brandGold}>
          {label}
        </AppText>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    height: 50,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  solid: {
    backgroundColor: colors.brandGold,
    ...shadows.goldGlow,
  },
  ghost: {
    backgroundColor: alpha(colors.brandGold, 0.12),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandGold, 0.45),
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.4,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
  },
})
