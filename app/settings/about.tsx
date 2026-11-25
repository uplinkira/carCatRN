/** 关于。对应 Swift 版 Features/Me/AboutView.swift */
import { Stack } from 'expo-router'
import { Image, StyleSheet, View } from 'react-native'

import { GlassCard } from '@/components/cards/GlassCard'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { useStore } from '@/store'
import { colors, spacing } from '@/theme'

export default function AboutScreen() {
  const device = useStore((s) => s.device)

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: '关于',
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      />
      <Screen scroll>
        <View style={styles.header}>
          <Image source={require('../../assets/icon.png')} style={styles.logo} accessibilityLabel="HaQimi Store" />
          <AppText token="displayL">气味相册</AppText>
          <AppText token="bodyS" color={colors.textSecondary}>
            自驾气味相册 —— 把前挡风玻璃里的风景，变成此刻香气、永久 live 记忆。
          </AppText>
        </View>

        <GlassCard>
          <InfoRow label="App 版本" value="0.1.0 (carCatRN)" />
          <InfoRow label="设备固件" value={device.firmwareVersion} />
          <InfoRow label="设备序列号" value={device.serialNumber} />
        </GlassCard>
      </Screen>
    </>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText token="bodyM" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText token="monoS" color={colors.textMuted}>
        {value}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  logo: { width: 72, height: 72, borderRadius: 16 },
  header: { gap: spacing.s, paddingTop: spacing.l },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.l,
    paddingVertical: spacing.s,
  },
})
