/** 扫描结果列表。联调阶段第一眼看的就是这里有没有东西。 */
import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/misc/Text'
import type { DiscoveredDevice } from '@/core/ble'
import { alpha, colors, radius, spacing } from '@/theme'

interface Props {
  devices: DiscoveredDevice[]
  connectingId: string | null
  onSelect: (id: string) => void
}

export function DeviceScanList({ devices, connectingId, onSelect }: Props) {
  return (
    <View style={styles.root}>
      {devices.map((device) => (
        <Pressable
          key={device.id}
          accessibilityRole="button"
          disabled={connectingId !== null}
          onPress={() => onSelect(device.id)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Ionicons name="bluetooth" size={18} color={colors.brandGold} />

          <View style={styles.text}>
            <AppText token="labelL" numberOfLines={1}>
              {device.name}
            </AppText>
            <AppText token="captionS" color={colors.textMuted} numberOfLines={1}>
              {device.subtitle}
            </AppText>
          </View>

          <SignalBars rssi={device.rssi} />

          {connectingId === device.id ? (
            <ActivityIndicator size="small" color={colors.brandGold} />
          ) : (
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          )}
        </Pressable>
      ))}
    </View>
  )
}

/**
 * RSSI 强度条。-55 以上算强，-85 以下算弱。
 *
 * Web Bluetooth 拿不到 RSSI（传进来是 NaN），这时显示占位符而不是画成"信号最差"，
 * 否则用户会以为设备离得远。
 */
function SignalBars({ rssi }: { rssi: number }) {
  if (Number.isNaN(rssi)) {
    return (
      <AppText token="captionS" color={colors.textMuted}>
        —
      </AppText>
    )
  }

  const level = rssi >= -55 ? 3 : rssi >= -70 ? 2 : rssi >= -85 ? 1 : 0
  const tint =
    level >= 2 ? colors.statusOnline : level === 1 ? colors.statusWarning : colors.statusError

  return (
    <View style={styles.bars}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[
            styles.bar,
            { height: 6 + i * 4, backgroundColor: i < level ? tint : alpha(colors.textMuted, 0.4) },
          ]}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: spacing.s },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.l,
    backgroundColor: colors.bgCard,
    borderRadius: radius.l,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.06),
  },
  pressed: { opacity: 0.75 },
  text: { flex: 1, gap: 2 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 3, borderRadius: 2 },
})
