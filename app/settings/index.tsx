/** 设置。对应 Swift 版 Features/Me/SettingsView.swift */
import { Stack } from 'expo-router'
import { StyleSheet, Switch, View } from 'react-native'
import { useState } from 'react'

import { GlassCard } from '@/components/cards/GlassCard'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { transportInfo } from '@/core/ble'
import { useStore } from '@/store'
import { colors, spacing } from '@/theme'

export default function SettingsScreen() {
  const transportKind = useStore((s) => s.transportKind)
  const transport = transportInfo(transportKind)
  const [autoReconnect, setAutoReconnect] = useState(true)
  const [hapticsOn, setHapticsOn] = useState(true)

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: '设置',
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      />
      <Screen scroll>
        <GlassCard padded={false}>
          <Row
            label="自动重连上次设备"
            hint="P5 实现，当前开关仅保存偏好"
            value={autoReconnect}
            onChange={setAutoReconnect}
          />
          <View style={styles.divider} />
          <Row label="触感反馈" value={hapticsOn} onChange={setHapticsOn} />
        </GlassCard>

        <GlassCard>
          <View style={styles.connectionHeader}>
            <AppText token="labelL">连接方式</AppText>
            <AppText
              token="labelM"
              color={transport.isReal ? colors.statusOnline : colors.statusWarning}
            >
              {transport.label}
            </AppText>
          </View>
          <AppText token="captionM" color={colors.textMuted} style={styles.hint}>
            {transport.description}
          </AppText>
          <AppText token="monoS" color={colors.textMuted} style={styles.hint}>
            {transport.tech}
          </AppText>
        </GlassCard>

        <GlassCard>
          <AppText token="labelL">数据</AppText>
          <AppText token="captionM" color={colors.textMuted} style={styles.hint}>
            气味卡片与香瓶余量保存在本机（MMKV）。云端同步为 P6 内容，当前没有后端。
          </AppText>
        </GlassCard>
      </Screen>
    </>
  )
}

function Row({
  label,
  hint,
  value,
  onChange,
}: {
  label: string
  hint?: string
  value: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <AppText token="bodyM">{label}</AppText>
        {hint && (
          <AppText token="captionS" color={colors.textMuted}>
            {hint}
          </AppText>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.brandGold, false: colors.bgGlass }}
        thumbColor={colors.textPrimary}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.l,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
  },
  rowText: { flex: 1, gap: 2 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginLeft: spacing.l,
  },
  hint: { marginTop: spacing.s },
  connectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
