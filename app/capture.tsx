/**
 * 捕捉流程全屏 modal。
 *
 * ⚠️ 当前是**功能骨架**，不是最终效果。状态机、指令下发、卡片生成都已跑通，
 *    但 5 步的动效（麦克风波形 / 3-2-1 倒计时 / 香调环绕 / 粒子扩散 / 卡片飞入）
 *    还是简化版。按 dev_plan P4 单独排 3 天用 Skia + Reanimated 重做。
 *    这里刻意不做半吊子动画 —— 糊弄出来的效果比没有更伤 demo。
 */
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

import { BrandButton } from '@/components/buttons/BrandButton'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { ScentChip } from '@/components/scent/ScentChip'
import { STEP_TITLE, progress } from '@/features/capture/captureMachine'
import { scentFamilyEmoji } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, scentColor, spacing } from '@/theme'

export default function CaptureScreen() {
  const router = useRouter()
  const step = useStore((s) => s.captureStep)
  const family = useStore((s) => s.captureFamily)
  const draft = useStore((s) => s.captureDraft)
  const cancelCapture = useStore((s) => s.cancelCapture)
  const commitCapture = useStore((s) => s.commitCapture)

  const tint = scentColor(family)

  function close() {
    cancelCapture()
    router.back()
  }

  function save() {
    const id = commitCapture()
    router.back()
    if (id) router.push(`/memory/${id}`)
  }

  return (
    <Screen>
      <View style={styles.body}>
        <View style={styles.header}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${progress(step) * 100}%`, backgroundColor: tint },
              ]}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="关闭"
            onPress={close}
            hitSlop={12}
          >
            <Ionicons name="close" size={24} color={colors.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.stage}>
          <Animated.View key={step} entering={FadeIn.duration(280)} exiting={FadeOut.duration(160)}>
            <View
              style={[
                styles.orb,
                { borderColor: alpha(tint, 0.5), backgroundColor: alpha(tint, 0.14) },
              ]}
            >
              <AppText token="displayXL">{scentFamilyEmoji[family]}</AppText>
            </View>
          </Animated.View>

          <AppText token="displayM" style={styles.center}>
            {STEP_TITLE[step]}
          </AppText>

          {step === 'choosing' && (
            <View style={styles.chips}>
              <ScentChip family={family} selected />
            </View>
          )}

          {step === 'spraying' && (
            <AppText token="bodyS" color={colors.textSecondary} style={styles.center}>
              指令已发往设备，正在释放香氛
            </AppText>
          )}

          {step === 'result' && draft && (
            <View style={styles.result}>
              <AppText token="labelL">{draft.title}</AppText>
              <AppText token="captionM" color={colors.textMuted}>
                {draft.subtitle}
              </AppText>
            </View>
          )}
        </View>

        {step === 'result' ? (
          <View style={styles.actions}>
            <BrandButton label="存入相册" onPress={save} />
            <BrandButton label="丢弃" variant="ghost" onPress={close} />
          </View>
        ) : (
          <AppText token="captionM" color={colors.textMuted} style={styles.center}>
            动效为 P4 阶段的工作，当前是流程骨架
          </AppText>
        )}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: spacing.xl, paddingVertical: spacing.l, gap: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.brandCream, 0.12),
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.pill },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  orb: {
    width: 156,
    height: 156,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  chips: { flexDirection: 'row', gap: spacing.s },
  result: { alignItems: 'center', gap: spacing.xs },
  actions: { gap: spacing.m },
})
