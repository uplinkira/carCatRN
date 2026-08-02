/** 香水 + 香方库。对应 Swift 版 Features/Scents/ScentsView.swift */
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Pressable, StyleSheet, View } from 'react-native'

import { GlassCard } from '@/components/cards/GlassCard'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { BottleLevel } from '@/components/scent/BottleLevel'
import {
  BOTTLE_LOW_THRESHOLD,
  heroImage,
  isLoadedFamily,
  scentFamilyEmoji,
  type LibraryScent,
} from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, scentColor, spacing } from '@/theme'

export default function ScentsScreen() {
  const bottles = useStore((s) => s.bottles)
  const library = useStore((s) => s.library)
  const sprayRecipe = useStore((s) => s.sprayRecipe)

  const lowBottles = bottles.filter((b) => b.level < BOTTLE_LOW_THRESHOLD)

  return (
    <Screen scroll bottomInset={120}>
      <View style={styles.hero}>
        <Image
          source={heroImage.Sky}
          style={styles.heroImage}
          contentFit="cover"
          transition={240}
        />
        <View style={styles.heroText}>
          <AppText token="displayL">香水</AppText>
          <AppText token="captionM" color={colors.textSecondary}>
            {lowBottles.length > 0
              ? `${lowBottles.length} 瓶余量偏低，建议补货`
              : '所有香瓶余量充足'}
          </AppText>
        </View>
      </View>

      <GlassCard>
        <AppText token="labelL">当前装载（3 个雾化器）</AppText>
        <View style={styles.bottles}>
          {bottles.map((bottle) => (
            <BottleLevel key={bottle.id} bottle={bottle} />
          ))}
        </View>
        <AppText token="captionS" color={colors.textMuted} style={styles.note}>
          余量为本地估算值，设备上报能力上线后（P5）将改为实时读数
        </AppText>
      </GlassCard>

      <View style={styles.section}>
        <AppText token="labelL">香方库</AppText>
        <View style={styles.grid}>
          {library.map((scent) => (
            <ScentTile
              key={scent.id}
              scent={scent}
              onSpray={() =>
                void sprayRecipe({
                  id: scent.id,
                  name: scent.name,
                  family: scent.family,
                  topNotes: [],
                  middleNotes: [],
                  baseNotes: [],
                  intensity: 0.7,
                  durationMinutes: 8,
                  bottleRatios: { '1': 1 },
                })
              }
            />
          ))}
        </View>
      </View>
    </Screen>
  )
}

function ScentTile({ scent, onSpray }: { scent: LibraryScent; onSpray: () => void }) {
  const tint = scentColor(scent.family)
  // 机器上只有 3 个雾化器，没装的香调不给点，省得点了才报错
  const loaded = isLoadedFamily(scent.family)
  return (
    <View style={[styles.tile, { borderColor: alpha(tint, 0.3) }]}>
      <View style={styles.tileHeader}>
        <AppText token="bodyL">{scentFamilyEmoji[scent.family]}</AppText>
        {scent.isRecommended && (
          <View style={[styles.badge, { backgroundColor: alpha(tint, 0.25) }]}>
            <AppText token="captionS" color={tint}>
              推荐
            </AppText>
          </View>
        )}
      </View>

      <AppText token="labelL" numberOfLines={1}>
        {scent.name}
      </AppText>
      <AppText token="captionS" color={colors.textMuted} numberOfLines={2} style={styles.tileDesc}>
        {scent.description}
      </AppText>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`喷香 ${scent.name}`}
        accessibilityState={{ disabled: !loaded }}
        disabled={!loaded}
        onPress={onSpray}
        style={({ pressed }) => [styles.tileAction, pressed && styles.pressed]}
      >
        <Ionicons
          name={loaded ? 'sparkles-outline' : 'remove-circle-outline'}
          size={13}
          color={loaded ? tint : colors.textMuted}
        />
        <AppText token="labelM" color={loaded ? tint : colors.textMuted}>
          {loaded ? '喷这个' : '未装载'}
        </AppText>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { gap: spacing.m, paddingTop: spacing.l },
  heroImage: { width: '100%', height: 120, borderRadius: radius.xl },
  heroText: { gap: spacing.xs },
  bottles: { flexDirection: 'row', gap: spacing.m, marginTop: spacing.l },
  note: { marginTop: spacing.m },
  section: { gap: spacing.m },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
  tile: {
    width: '47.5%',
    flexGrow: 1,
    gap: spacing.xs,
    padding: spacing.m,
    borderRadius: radius.l,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: colors.bgCard,
  },
  tileHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { paddingHorizontal: spacing.s, paddingVertical: 1, borderRadius: radius.pill },
  tileDesc: { minHeight: 32 },
  tileAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.s,
  },
  pressed: { opacity: 0.7 },
})
