/**
 * 喷香键。整个 App 最常被点的按钮，也是硬件 demo 的主角。
 *
 * 硬件是 3 个雾化器、单次固定 10 秒，所以这里的核心不是"发个指令"，
 * 而是**把那 10 秒表达清楚**：
 *
 * - 按下后按钮立刻锁住，显示倒计时秒数和进度条，用户知道正在喷、还剩多久
 * - 其余按钮同时变灰 —— 设备一次只能喷一个，让人点了也白点很糟
 * - 喷完自动恢复；固件没回 DONE 时靠 store 的兜底解锁，不会卡死
 * - 失败必须有人话：没连设备、香调没装载、设备无响应，三种说法各不相同
 */
import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

import { AppText } from '@/components/misc/Text'
import { ATOMIZERS, scentFamilyEmoji, type Atomizer } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, scentColor, spacing } from '@/theme'

export function QuickSprayBar() {
  const spray = useStore((s) => s.spray)
  const remainSec = useStore((s) => s.sprayRemainSec)
  const lastCommandMessage = useStore((s) => s.lastCommandMessage)
  const spraySlot = useStore((s) => s.spraySlot)
  const stopSpray = useStore((s) => s.stopSpray)

  const busy = spray.phase !== 'idle'

  return (
    <View style={styles.root}>
      <View style={styles.titleRow}>
        <AppText token="labelL">一键喷香</AppText>
        <AppText token="captionS" color={colors.textMuted} numberOfLines={1} style={styles.flex}>
          {lastCommandMessage}
        </AppText>
      </View>

      <View style={styles.buttons}>
        {ATOMIZERS.map((atomizer) => (
          <SprayButton
            key={atomizer.slot}
            atomizer={atomizer}
            active={spray.slot === atomizer.slot}
            phase={spray.phase}
            remainSec={remainSec}
            progress={progressOf(spray.endsAt, spray.durationMs)}
            disabled={busy && spray.slot !== atomizer.slot}
            onPress={() => void spraySlot(atomizer.slot, atomizer.name)}
          />
        ))}
      </View>

      {spray.phase === 'spraying' && (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(160)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="停止喷香"
            onPress={() => void stopSpray()}
            style={({ pressed }) => [styles.stopButton, pressed && styles.pressed]}
          >
            <Ionicons name="stop-circle-outline" size={14} color={colors.textSecondary} />
            <AppText token="labelM" color={colors.textSecondary}>
              停止
            </AppText>
          </Pressable>
        </Animated.View>
      )}
    </View>
  )
}

/** 剩余进度 0..1，用于按钮底部的进度条 */
function progressOf(endsAt: number, durationMs: number): number {
  if (endsAt <= 0 || durationMs <= 0) return 0
  const remain = Math.max(0, endsAt - Date.now())
  return Math.min(1, Math.max(0, remain / durationMs))
}

interface ButtonProps {
  atomizer: Atomizer
  active: boolean
  phase: 'idle' | 'pending' | 'spraying'
  remainSec: number
  progress: number
  disabled: boolean
  onPress: () => void
}

function SprayButton({
  atomizer,
  active,
  phase,
  remainSec,
  progress,
  disabled,
  onPress,
}: ButtonProps) {
  const tint = scentColor(atomizer.family)
  const spraying = active && phase === 'spraying'
  const pending = active && phase === 'pending'

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`喷香 ${atomizer.name}`}
      accessibilityState={{ disabled: disabled || active, busy: spraying }}
      disabled={disabled || active}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          borderColor: alpha(tint, active ? 0.9 : 0.45),
          backgroundColor: alpha(tint, active ? 0.24 : 0.14),
        },
        disabled && styles.dimmed,
        pressed && styles.pressed,
      ]}
    >
      {/* 剩余时间进度条：从满到空，直观表达「还在喷」 */}
      {spraying && (
        <View
          style={[
            styles.progress,
            { width: `${progress * 100}%`, backgroundColor: alpha(tint, 0.35) },
          ]}
        />
      )}

      <AppText token="bodyL">{scentFamilyEmoji[atomizer.family]}</AppText>

      {spraying ? (
        <AppText token="labelM" color={tint}>
          {remainSec}s
        </AppText>
      ) : pending ? (
        <AppText token="labelM" color={colors.textMuted}>
          发送中
        </AppText>
      ) : (
        <AppText token="labelM" color={tint} numberOfLines={1}>
          {atomizer.family}
        </AppText>
      )}

      <AppText token="captionS" color={colors.textMuted} numberOfLines={1}>
        {atomizer.name}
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
    overflow: 'hidden',
  },
  progress: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  dimmed: { opacity: 0.35 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  stopButton: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.s,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.brandCream, 0.08),
  },
})
