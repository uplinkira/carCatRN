/** 气味记忆卡片。对应 Swift 版 Components/Cards/MemoryCard.swift */
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/misc/Text'
import { heroImage, sceneIcon, type Memory } from '@/models'
import { alpha, colors, haptic, radius, scentColor, shadows, spacing } from '@/theme'
import { relativeDate } from '@/utils/date'

interface Props {
  memory: Memory
  onPress: () => void
}

export function MemoryCard({ memory, onPress }: Props) {
  const tint = scentColor(memory.recipe.family)
  const source = memory.imageName === 'Hero/Sunset' ? heroImage.Sunset : heroImage.Sky

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${memory.title}，${memory.locationName}`}
      onPress={() => {
        haptic.light()
        onPress()
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.imageWrap}>
        <Image source={source} style={styles.image} contentFit="cover" transition={220} />
        {memory.isLivePhoto && (
          <View style={styles.liveBadge}>
            <Ionicons name="radio-outline" size={10} color={colors.textPrimary} />
            <AppText token="captionS" color={colors.textPrimary}>
              LIVE
            </AppText>
          </View>
        )}
        <View style={[styles.familyBar, { backgroundColor: tint }]} />
      </View>

      <View style={styles.body}>
        <AppText token="labelL" numberOfLines={1}>
          {memory.title}
        </AppText>

        <View style={styles.metaRow}>
          <Ionicons name={sceneIcon[memory.sceneType]} size={12} color={colors.textMuted} />
          <AppText token="captionS" color={colors.textMuted} numberOfLines={1} style={styles.flex}>
            {memory.locationName}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText token="captionS" color={tint}>
            {memory.recipe.family}
          </AppText>
          <AppText token="captionS" color={colors.textMuted}>
            · {relativeDate(memory.date)}
          </AppText>
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.bgCard,
    borderRadius: radius.l,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.06),
    ...shadows.subtle,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  imageWrap: { height: 132, backgroundColor: colors.bgGlass },
  image: { width: '100%', height: '100%' },
  liveBadge: {
    position: 'absolute',
    top: spacing.s,
    left: spacing.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.s,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.overlay,
  },
  familyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
  },
  body: {
    padding: spacing.m,
    gap: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  flex: { flex: 1 },
})
