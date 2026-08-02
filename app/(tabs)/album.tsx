/** 气味相册。对应 Swift 版 Features/Album/AlbumView.swift */
import { FlashList } from '@shopify/flash-list'
import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { MemoryCard } from '@/components/cards/MemoryCard'
import { EmptyState } from '@/components/misc/EmptyState'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { ScentChip } from '@/components/scent/ScentChip'
import { SCENT_FAMILIES } from '@/models'
import { useStore, type AlbumFilter } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'

export default function AlbumScreen() {
  const router = useRouter()
  const memories = useStore((s) => s.memories)
  const filter = useStore((s) => s.albumFilter)
  const setFilter = useStore((s) => s.setAlbumFilter)

  const filtered = useMemo(
    () => (filter === 'all' ? memories : memories.filter((m) => m.recipe.family === filter)),
    [memories, filter],
  )

  return (
    <Screen>
      <View style={styles.header}>
        <AppText token="displayL">气味相册</AppText>
        <AppText token="captionM" color={colors.textSecondary}>
          共 {memories.length} 张气味卡片
        </AppText>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        style={styles.filterBar}
      >
        <FilterPill label="全部" active={filter === 'all'} onPress={() => setFilter('all')} />
        {SCENT_FAMILIES.map((family) => (
          <ScentChip
            key={family}
            family={family}
            selected={filter === family}
            onPress={() => setFilter(filter === family ? 'all' : (family as AlbumFilter))}
          />
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <EmptyState
          icon="images-outline"
          title="这个香调还没有记忆"
          description="长按中央按钮，捕捉此刻的味道"
          actionLabel="看全部"
          onAction={() => setFilter('all')}
        />
      ) : (
        <FlashList
          data={filtered}
          numColumns={2}
          estimatedItemSize={230}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <View style={[styles.cell, index % 2 === 0 ? styles.cellLeft : styles.cellRight]}>
              <MemoryCard memory={item} onPress={() => router.push(`/memory/${item.id}`)} />
            </View>
          )}
        />
      )}
    </Screen>
  )
}

function FilterPill({
  label,
  active,
  onPress,
}: {
  label: string
  active: boolean
  onPress: () => void
}) {
  return (
    <View style={styles.pillWrap}>
      <AppText
        token="labelM"
        color={active ? colors.bgDeep : colors.textSecondary}
        onPress={onPress}
        style={[styles.pill, active && styles.pillActive]}
      >
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.l, paddingTop: spacing.l, gap: spacing.xs },
  filterBar: { flexGrow: 0, marginTop: spacing.l },
  filters: { paddingHorizontal: spacing.l, gap: spacing.s, alignItems: 'center' },
  pillWrap: { justifyContent: 'center' },
  pill: {
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.s - 2,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.2),
    overflow: 'hidden',
  },
  pillActive: {
    backgroundColor: colors.brandGold,
    borderColor: colors.brandGold,
  },
  list: { paddingHorizontal: spacing.l - spacing.xs, paddingTop: spacing.l, paddingBottom: 120 },
  cell: { flex: 1, paddingBottom: spacing.m },
  cellLeft: { paddingRight: spacing.xs, paddingLeft: spacing.xs },
  cellRight: { paddingLeft: spacing.xs, paddingRight: spacing.xs },
})
