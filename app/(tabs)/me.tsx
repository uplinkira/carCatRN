/** 我的。对应 Swift 版 Features/Me/MeView.swift */
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { GlassCard } from '@/components/cards/GlassCard'
import { Screen } from '@/components/misc/Screen'
import { StatusDot } from '@/components/misc/StatusDot'
import { AppText } from '@/components/misc/Text'
import { transportInfo } from '@/core/ble'
import { isSubscriptionActive, tierPrice } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'
import { formatDate } from '@/utils/date'

interface Row {
  icon: React.ComponentProps<typeof Ionicons>['name']
  label: string
  href: string
  hint?: string
}

export default function MeScreen() {
  const router = useRouter()
  const user = useStore((s) => s.user)
  const memories = useStore((s) => s.memories)
  const connection = useStore((s) => s.connection)
  const transportKind = useStore((s) => s.transportKind)

  const rows: Row[] = [
    { icon: 'bluetooth-outline', label: '设备配对', href: '/device/pairing' },
    { icon: 'camera-outline', label: '设备拍照', href: '/device/photo' },
    { icon: 'color-palette-outline', label: '设备皮肤', href: '/device/skin' },
    {
      icon: 'bug-outline',
      label: 'BLE 调试',
      href: '/device/ble-debug',
      hint: transportInfo(transportKind).label,
    },
    { icon: 'diamond-outline', label: '会员订阅', href: '/settings/subscription' },
    { icon: 'settings-outline', label: '设置', href: '/settings' },
    { icon: 'information-circle-outline', label: '关于', href: '/settings/about' },
  ]

  return (
    <Screen scroll bottomInset={120}>
      <GlassCard style={styles.profile}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={28} color={colors.brandGold} />
        </View>

        <View style={styles.profileText}>
          <AppText token="displayM">{user.nickname}</AppText>
          <AppText token="captionM" color={colors.textMuted}>
            {formatDate(user.joinDate)} 加入
            {user.subscription && isSubscriptionActive(user.subscription)
              ? ` · ${user.subscription.tier} ${tierPrice[user.subscription.tier]}`
              : ' · 免费版'}
          </AppText>
        </View>
      </GlassCard>

      <View style={styles.stats}>
        <StatCell value={String(memories.length)} label="气味卡片" />
        <StatCell value={`${Math.round(user.totalKm)}`} label="累计公里" />
        <StatCell
          value={String(memories.reduce((sum, m) => sum + m.replayCount, 0))}
          label="累计重放"
        />
      </View>

      <GlassCard padded={false}>
        <View style={styles.deviceRow}>
          <AppText token="labelM" color={colors.textSecondary}>
            设备状态
          </AppText>
          <StatusDot status={connection.status} />
        </View>
        <View style={styles.divider} />
        <View style={styles.deviceRow}>
          <AppText token="captionM" color={colors.textMuted} numberOfLines={2} style={styles.flex}>
            {connection.summary}
          </AppText>
        </View>
      </GlassCard>

      <GlassCard padded={false}>
        {rows.map((row, index) => (
          <View key={row.href}>
            {index > 0 && <View style={styles.divider} />}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(row.href as never)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Ionicons name={row.icon} size={18} color={colors.textSecondary} />
              <AppText token="bodyM" style={styles.flex}>
                {row.label}
              </AppText>
              {row.hint && (
                <AppText token="captionS" color={colors.textMuted}>
                  {row.hint}
                </AppText>
              )}
              <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
            </Pressable>
          </View>
        ))}
      </GlassCard>
    </Screen>
  )
}

function StatCell({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statCell}>
      <AppText token="displayM" color={colors.brandGold}>
        {value}
      </AppText>
      <AppText token="captionS" color={colors.textMuted}>
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.l, marginTop: spacing.l },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.brandGold, 0.15),
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: { flex: 1, gap: spacing.xs },
  stats: { flexDirection: 'row', gap: spacing.m },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.l,
    backgroundColor: colors.bgCard,
    borderRadius: radius.l,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.l - 2,
  },
  pressed: { opacity: 0.65 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginLeft: spacing.l,
  },
  flex: { flex: 1 },
})
