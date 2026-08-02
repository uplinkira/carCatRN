/**
 * 快捷喷香。对应 Swift 版 Features/Home/QuickSprayBar.swift
 *
 * 这是整个 App 里最常被点的按钮，也是硬件 demo 的主角。
 * 开发原则 §2.5：失败必须可见 —— 未连接时点下去要明确说"为什么没喷"，
 * 不能只是没反应。
 */
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

import { AppText } from '@/components/misc/Text'
import { NATIVE_FAMILIES, scentFamilyEmoji, type ScentFamily } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, scentColor, spacing } from '@/theme'

const FEEDBACK_MS = 2200

export function QuickSprayBar() {
  const sprayFamily = useStore((s) => s.sprayFamily)
  const lastCommandMessage = useStore((s) => s.lastCommandMessage)
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null)

  async function handlePress(family: ScentFamily) {
    const ok = await sprayFamily(family)
    setFeedback(
      ok
        ? { text: `✨ 正在喷香「${family}」`, isError: false }
        : { text: useStore.getState().lastCommandMessage, isError: true },
    )
    setTimeout(() => setFeedback(null), FEEDBACK_MS)
  }

  return (
    <View style={styles.root}>
      <View style={styles.titleRow}>
        <AppText token="labelL">一键喷香</AppText>
        <AppText token="captionS" color={colors.textMuted} numberOfLines={1} style={styles.flex}>
          {lastCommandMessage}
        </AppText>
      </View>

      <View style={styles.buttons}>
        {NATIVE_FAMILIES.map((family) => (
          <SprayButton key={family} family={family} onPress={() => handlePress(family)} />
        ))}
      </View>

      {feedback && (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)}>
          <AppText
            token="labelM"
            color={feedback.isError ? colors.statusError : colors.brandGold}
            style={styles.feedback}
          >
            {feedback.text}
          </AppText>
        </Animated.View>
      )}
    </View>
  )
}

function SprayButton({ family, onPress }: { family: ScentFamily; onPress: () => void }) {
  const tint = scentColor(family)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`喷香 ${family}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: alpha(tint, 0.45), backgroundColor: alpha(tint, 0.14) },
        pressed && styles.pressed,
      ]}
    >
      <AppText token="bodyL">{scentFamilyEmoji[family]}</AppText>
      <AppText token="labelM" color={tint}>
        {family}
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  root: { gap: spacing.m },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.s },
  flex: { flex: 1, textAlign: 'right' },
  buttons: { flexDirection: 'row', gap: spacing.s },
  button: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.m,
    borderRadius: radius.l,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  feedback: { textAlign: 'center' },
})
