/** 首页。对应 Swift 版 Features/Home/HomeView.swift */
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { GlassCard } from '@/components/cards/GlassCard'
import { MemoryCard } from '@/components/cards/MemoryCard'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { DeviceStatusCard } from '@/features/home/DeviceStatusCard'
import { QuickSprayBar } from '@/features/home/QuickSprayBar'
import { heroImage } from '@/models'
import { useStore } from '@/store'
import { colors, radius, spacing } from '@/theme'

export default function HomeScreen() {
  const router = useRouter()
  const memories = useStore((s) => s.memories)
  const user = useStore((s) => s.user)

  const latest = memories.slice(0, 5)

  return (
    <Screen scroll bottomInset={96}>
      <View style={styles.greeting}>
        <AppText token="displayL">你好，{user.nickname}</AppText>
        <AppText token="bodyS" color={colors.textSecondary}>
          记录每一次旅程的味道，定制你的专属芬芳
        </AppText>
      </View>

      <DeviceStatusCard />

      <QuickSprayBar />

      <GlassCard padded={false}>
        <Image source={heroImage.Sunset} style={styles.mood} contentFit="cover" transition={240} />
        <View style={styles.moodBody}>
          <AppText token="labelL">此刻氛围</AppText>
          <AppText token="captionM" color={colors.textSecondary}>
            夕阳正好，适合来点海盐与琥珀的味道
          </AppText>
        </View>
      </GlassCard>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <AppText token="labelL">最近的气味</AppText>
          <Pressable onPress={() => router.push('/(tabs)/album')}>
            <AppText token="labelM" color={colors.brandGold}>
              全部
            </AppText>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
        >
          {latest.map((memory) => (
            <View key={memory.id} style={styles.stripItem}>
              <MemoryCard memory={memory} onPress={() => router.push(`/memory/${memory.id}`)} />
            </View>
          ))}
        </ScrollView>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  greeting: { gap: spacing.xs, paddingTop: spacing.l },
  mood: { width: '100%', height: 130 },
  moodBody: { padding: spacing.l, gap: spacing.xs },
  section: { gap: spacing.m },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  strip: { gap: spacing.m, paddingRight: spacing.l },
  stripItem: { width: 168, borderRadius: radius.l },
})
