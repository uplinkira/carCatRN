/**
 * 中央唤醒球。对应 Swift 版 Components/Device/WakeOrb.swift
 *
 * 长按 600ms 触发捕捉流程；短按只给提示，避免误触直接进全屏动画。
 * 呼吸动画跑在 UI 线程（Reanimated），滚动时不掉帧。
 */
import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { alpha, colors, haptic, radius, shadows } from '@/theme'

const SIZE = 62

interface Props {
  onLongPress: () => void
  onPress?: () => void
  active?: boolean
}

export function WakeOrb({ onLongPress, onPress, active = false }: Props) {
  const breathe = useSharedValue(1)

  useEffect(() => {
    breathe.value = withRepeat(
      withTiming(active ? 1.1 : 1.045, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    )
  }, [active, breathe])

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathe.value }],
  }))

  return (
    <Animated.View style={[styles.wrap, animatedStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="长按唤醒 HaQimi 捕捉此刻"
        delayLongPress={600}
        onLongPress={() => {
          haptic.heavy()
          onLongPress()
        }}
        onPress={onPress}
        style={({ pressed }) => [styles.orb, pressed && styles.pressed]}
      >
        <Ionicons name="sparkles" size={26} color={colors.bgDeep} />
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    width: SIZE,
    height: SIZE,
  },
  orb: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    backgroundColor: colors.brandGold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: alpha(colors.brandCream, 0.35),
    ...shadows.goldGlow,
  },
  pressed: { opacity: 0.88 },
})
