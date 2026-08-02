/** 会员订阅。对应 Swift 版 Features/Scents/SubscriptionView.swift（纯展示，不含内购） */
import { Ionicons } from '@expo/vector-icons'
import { Stack } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { GlassCard } from '@/components/cards/GlassCard'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { SUBSCRIPTION_TIERS, tierFeatures, tierPrice, type SubscriptionTier } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'

export default function SubscriptionScreen() {
  const current = useStore((s) => s.user.subscription?.tier ?? '免费版')

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: '会员订阅',
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      />
      <Screen scroll>
        <AppText token="captionM" color={colors.textMuted} style={styles.notice}>
          内购未接入。这一页是价格与权益展示，实际支付需要 App Store 内购能力（P7 之后）。
        </AppText>

        {SUBSCRIPTION_TIERS.map((tier) => (
          <TierCard key={tier} tier={tier} active={tier === current} />
        ))}
      </Screen>
    </>
  )
}

function TierCard({ tier, active }: { tier: SubscriptionTier; active: boolean }) {
  return (
    <GlassCard style={active ? styles.activeCard : undefined}>
      <View style={styles.header}>
        <AppText token="displayM">{tier}</AppText>
        <AppText token="labelL" color={colors.brandGold}>
          {tierPrice[tier]}
        </AppText>
      </View>

      {active && (
        <View style={styles.badge}>
          <Ionicons name="checkmark-circle" size={13} color={colors.brandGold} />
          <AppText token="captionM" color={colors.brandGold}>
            当前方案
          </AppText>
        </View>
      )}

      <View style={styles.features}>
        {tierFeatures[tier].map((feature) => (
          <View key={feature} style={styles.feature}>
            <Ionicons name="checkmark" size={13} color={colors.textSecondary} />
            <AppText token="bodyS" color={colors.textSecondary}>
              {feature}
            </AppText>
          </View>
        ))}
      </View>
    </GlassCard>
  )
}

const styles = StyleSheet.create({
  notice: { paddingTop: spacing.l },
  activeCard: { borderColor: alpha(colors.brandGold, 0.5), borderWidth: 1 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.s,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.s,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.brandGold, 0.14),
  },
  features: { gap: spacing.s, marginTop: spacing.l },
  feature: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
})
