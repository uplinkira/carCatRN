/**
 * 首页设备状态卡。对应 Swift 版 Features/Home/DeviceStatusCard.swift
 *
 * 这张卡是"设备到底连上没有"的唯一权威显示。它读的是 connection.status，
 * 不是任何 mock 字段 —— Swift 版早期把 MockDevice.isOnline 写成 true，
 * 结果没连设备也显示在线，联调时误导了人。
 */
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { GlassCard } from '@/components/cards/GlassCard'
import { CatDevice } from '@/components/device/CatDevice'
import { StatusDot } from '@/components/misc/StatusDot'
import { AppText } from '@/components/misc/Text'
import { BottleLevel } from '@/components/scent/BottleLevel'
import { useStore } from '@/store'
import { colors, spacing } from '@/theme'

export function DeviceStatusCard() {
  const router = useRouter()
  const device = useStore((s) => s.device)
  const skin = useStore((s) => s.skin)
  const connection = useStore((s) => s.connection)
  const bottles = useStore((s) => s.bottles)
  const transportKind = useStore((s) => s.transportKind)

  const online = connection.status === 'ready'

  return (
    <GlassCard>
      <View style={styles.header}>
        <CatDevice skin={skin} size={72} glowing={online} />

        <View style={styles.headerText}>
          <View style={styles.titleRow}>
            <AppText token="displayM" numberOfLines={1} style={styles.flex}>
              {device.name}
            </AppText>
            <StatusDot status={connection.status} />
          </View>

          <View style={styles.statsRow}>
            <Stat icon="battery-half-outline" value={`${Math.round(device.batteryLevel * 100)}%`} />
            <Stat icon="speedometer-outline" value={`${Math.round(device.totalKmDriven)} km`} />
            {transportKind === 'mock' && <Stat icon="flask-outline" value="模拟" />}
          </View>

          {/* 连接摘要必须常驻可见：失败原因、扫描进度全靠它 */}
          <AppText token="captionM" color={colors.textMuted} numberOfLines={2}>
            {online ? connection.summary : '未连接设备 · 相册与香水库可正常浏览'}
          </AppText>
        </View>
      </View>

      <View style={styles.bottles}>
        {bottles.map((bottle) => (
          <BottleLevel key={bottle.id} bottle={bottle} compact />
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/device/pairing')}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <AppText token="labelM" color={colors.brandGold}>
          {online ? '管理设备' : '连接设备'}
        </AppText>
        <Ionicons name="chevron-forward" size={14} color={colors.brandGold} />
      </Pressable>
    </GlassCard>
  )
}

function Stat({
  icon,
  value,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name']
  value: string
}) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={13} color={colors.textSecondary} />
      <AppText token="captionM" color={colors.textSecondary}>
        {value}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: spacing.l },
  headerText: { flex: 1, gap: spacing.s },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  flex: { flex: 1 },
  statsRow: { flexDirection: 'row', gap: spacing.l, flexWrap: 'wrap' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  bottles: {
    flexDirection: 'row',
    marginTop: spacing.l,
    gap: spacing.s,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xs,
    marginTop: spacing.m,
  },
  pressed: { opacity: 0.7 },
})
