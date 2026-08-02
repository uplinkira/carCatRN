/**
 * 气味记忆详情。对应 Swift 版 Features/Album/MemoryDetailView.swift
 *
 * 「远程复现」是这一页的核心动作，也是 demo 脚本 0:35 那一步。
 * 它必须按这张卡片自己的香方发指令 —— Swift 版这里写死发 "1"，所有卡片
 * 重放出来都是同一个香，是本次迁移明确要修掉的 bug。
 */
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { BrandButton } from '@/components/buttons/BrandButton'
import { GlassCard } from '@/components/cards/GlassCard'
import { EmptyState } from '@/components/misc/EmptyState'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { ScentChip } from '@/components/scent/ScentChip'
import { emotionEmoji, heroImage, isLoadedFamily, sceneIcon } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, scentColor, spacing } from '@/theme'
import { formatDate } from '@/utils/date'

export default function MemoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const memory = useStore((s) => s.memories.find((m) => m.id === id))
  const replayMemory = useStore((s) => s.replayMemory)
  const removeMemory = useStore((s) => s.removeMemory)
  const [replaying, setReplaying] = useState(false)

  if (!memory) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="找不到这张气味卡片"
          actionLabel="返回相册"
          onAction={() => router.replace('/(tabs)/album')}
        />
      </Screen>
    )
  }

  const tint = scentColor(memory.recipe.family)
  const source = memory.imageName === 'Hero/Sunset' ? heroImage.Sunset : heroImage.Sky
  const notLoaded = !isLoadedFamily(memory.recipe.family)

  async function handleReplay() {
    if (!memory) return
    setReplaying(true)
    await replayMemory(memory.id)
    setReplaying(false)
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: '',
          headerTransparent: true,
          headerTintColor: colors.textPrimary,
        }}
      />
      <Screen scroll>
        <Image source={source} style={styles.hero} contentFit="cover" transition={240} />

        <View style={styles.titleBlock}>
          <AppText token="displayL">{memory.title}</AppText>
          <AppText token="bodyS" color={colors.textSecondary}>
            {memory.subtitle}
          </AppText>
        </View>

        <GlassCard>
          <View style={styles.metaRow}>
            <Ionicons name={sceneIcon[memory.sceneType]} size={15} color={colors.textSecondary} />
            <AppText token="bodyM" style={styles.flex}>
              {memory.locationName}
            </AppText>
            <AppText token="captionM" color={colors.textMuted}>
              {formatDate(memory.date)}
            </AppText>
          </View>

          <View style={styles.divider} />

          <View style={styles.metaRow}>
            <AppText token="bodyM">{emotionEmoji[memory.emotion]}</AppText>
            <AppText token="bodyM" style={styles.flex}>
              {memory.emotion}
            </AppText>
            <AppText token="captionM" color={colors.textMuted}>
              {Math.round(memory.kmDriven)} km · 已重放 {memory.replayCount} 次
            </AppText>
          </View>
        </GlassCard>

        <GlassCard>
          <View style={styles.recipeHeader}>
            <AppText token="labelL">{memory.recipe.name}</AppText>
            <ScentChip family={memory.recipe.family} selected />
          </View>

          <View style={styles.notes}>
            <NoteRow label="前调" notes={memory.recipe.topNotes} tint={tint} />
            <NoteRow label="中调" notes={memory.recipe.middleNotes} tint={tint} />
            <NoteRow label="后调" notes={memory.recipe.baseNotes} tint={tint} />
          </View>

          <View style={styles.intensityRow}>
            <AppText token="captionM" color={colors.textMuted}>
              浓度 {Math.round(memory.recipe.intensity * 100)}% · 时长{' '}
              {memory.recipe.durationMinutes} 分钟
            </AppText>
          </View>
        </GlassCard>

        {notLoaded && (
          <View style={styles.warning}>
            <Ionicons name="information-circle-outline" size={15} color={colors.statusWarning} />
            <AppText token="captionM" color={colors.statusWarning} style={styles.flex}>
              机器上当前没装「{memory.recipe.family}
              」香水，这张卡片无法远程复现。换装对应香水后即可。
            </AppText>
          </View>
        )}

        <BrandButton label="远程复现" loading={replaying} onPress={() => void handleReplay()} />
        <BrandButton
          label="删除这张卡片"
          variant="ghost"
          onPress={() => {
            removeMemory(memory.id)
            router.back()
          }}
        />
      </Screen>
    </>
  )
}

function NoteRow({ label, notes, tint }: { label: string; notes: string[]; tint: string }) {
  if (notes.length === 0) return null
  return (
    <View style={styles.noteRow}>
      <AppText token="labelS" color={tint} style={styles.noteLabel}>
        {label}
      </AppText>
      <AppText token="bodyS" color={colors.textSecondary} style={styles.flex}>
        {notes.join(' · ')}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { width: '100%', height: 240, borderRadius: radius.xl, marginTop: spacing.xxl },
  titleBlock: { gap: spacing.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  flex: { flex: 1 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginVertical: spacing.m,
  },
  recipeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  notes: { gap: spacing.s, marginTop: spacing.l },
  noteRow: { flexDirection: 'row', gap: spacing.m },
  noteLabel: { width: 32 },
  intensityRow: { marginTop: spacing.l },
  warning: {
    flexDirection: 'row',
    gap: spacing.s,
    padding: spacing.m,
    borderRadius: radius.m,
    backgroundColor: alpha(colors.statusWarning, 0.12),
  },
})
