/**
 * ⭐ BLE 调试页。联调期间没有它，排查问题全靠猜。
 *
 * 显示三样东西：
 * 1. 当前协议参数（UUID / 指令码），方便和固件同事口头核对
 * 2. 原始收发日志（明文 + 十六进制 + 毫秒时间戳）
 * 3. 手动发指令的按钮，绕过所有业务逻辑直接打到传输层
 */
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'

import { BrandButton } from '@/components/buttons/BrandButton'
import { GlassCard } from '@/components/cards/GlassCard'
import { EmptyState } from '@/components/misc/EmptyState'
import { Screen } from '@/components/misc/Screen'
import { StatusDot } from '@/components/misc/StatusDot'
import { AppText } from '@/components/misc/Text'
import { DEFAULT_SPRAY_MS, NUS, transportInfo } from '@/core/ble'
import type { BleLogEntry } from '@/core/ble'
import { ATOMIZERS } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'
import { formatLogTime } from '@/utils/date'

export default function BleDebugScreen() {
  const connection = useStore((s) => s.connection)
  const bleLog = useStore((s) => s.bleLog)
  const clearBleLog = useStore((s) => s.clearBleLog)
  const sendRaw = useStore((s) => s.sendRawCommand)
  const ensureDevice = useStore((s) => s.ensureDevice)

  useEffect(() => {
    ensureDevice()
  }, [ensureDevice])
  const transportKind = useStore((s) => s.transportKind)
  const transport = transportInfo(transportKind)

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'BLE 调试',
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      />
      <Screen>
        <View style={styles.body}>
          <GlassCard>
            <View style={styles.row}>
              <AppText token="labelL">传输层</AppText>
              <AppText
                token="monoS"
                color={transport.isReal ? colors.statusOnline : colors.statusWarning}
              >
                {transport.tech}
              </AppText>
            </View>
            <View style={styles.row}>
              <AppText token="labelM" color={colors.textSecondary}>
                状态
              </AppText>
              <StatusDot status={connection.status} />
            </View>
            <View style={styles.row}>
              <AppText token="labelM" color={colors.textSecondary}>
                设备
              </AppText>
              <AppText token="monoS" color={colors.textMuted}>
                {connection.deviceId ?? '—'}
              </AppText>
            </View>

            <View style={styles.divider} />

            <ParamRow label="Service" value={NUS.SERVICE} />
            <ParamRow label="RX (写)" value={NUS.RX} />
            <ParamRow label="TX (通知)" value={NUS.TX} />
            <ParamRow label="喷香指令" value={'SPRAY 1 / 2 / 3'} />
            <ParamRow label="单次时长" value={`${DEFAULT_SPRAY_MS / 1000} 秒（以 ACK 回报为准）`} />
            <ParamRow label="协议版本" value="v2 · 行协议，每条以 \n 结尾" />
          </GlassCard>

          <GlassCard>
            <AppText token="labelL">手动发送</AppText>
            <AppText token="captionS" color={colors.textMuted} style={styles.hint}>
              绕过业务逻辑直接写特征，用来确认固件收没收到
            </AppText>

            <View style={styles.codeRow}>
              {ATOMIZERS.map((atomizer) => (
                <Pressable
                  key={atomizer.slot}
                  accessibilityRole="button"
                  accessibilityLabel={`发送 SPRAY ${atomizer.slot}`}
                  onPress={() => void sendRaw(`SPRAY ${atomizer.slot}`)}
                  style={({ pressed }) => [styles.codeButton, pressed && styles.pressed]}
                >
                  <AppText token="monoM" color={colors.brandGold}>
                    SPRAY {atomizer.slot}
                  </AppText>
                  <AppText token="captionS" color={colors.textMuted} numberOfLines={1}>
                    {atomizer.name}
                  </AppText>
                </Pressable>
              ))}
            </View>

            <View style={styles.codeRow}>
              {(['STOP', 'STATUS', 'PING'] as const).map((cmd) => (
                <Pressable
                  key={cmd}
                  accessibilityRole="button"
                  accessibilityLabel={`发送 ${cmd}`}
                  onPress={() => void sendRaw(cmd)}
                  style={({ pressed }) => [styles.codeButton, pressed && styles.pressed]}
                >
                  <AppText token="monoM" color={colors.textSecondary}>
                    {cmd}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </GlassCard>

          <View style={styles.logHeader}>
            <AppText token="labelL">收发日志（{bleLog.length}）</AppText>
            <BrandButton
              label="清空"
              variant="ghost"
              onPress={clearBleLog}
              style={styles.clearButton}
            />
          </View>

          {bleLog.length === 0 ? (
            <EmptyState
              icon="pulse-outline"
              title="还没有收发记录"
              description="连接设备并发一条指令试试"
            />
          ) : (
            <FlatList
              data={bleLog}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <LogRow entry={item} />}
              contentContainerStyle={styles.logList}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </Screen>
    </>
  )
}

function ParamRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText token="labelM" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText token="monoS" color={colors.textMuted} numberOfLines={1} style={styles.paramValue}>
        {value}
      </AppText>
    </View>
  )
}

const DIRECTION_META = {
  tx: { label: '发送 →', color: colors.brandGold },
  rx: { label: '← 接收', color: colors.statusOnline },
  system: { label: '系统', color: colors.textMuted },
} as const

function LogRow({ entry }: { entry: BleLogEntry }) {
  const meta = DIRECTION_META[entry.direction]
  return (
    <View style={[styles.logRow, { borderLeftColor: meta.color }]}>
      <View style={styles.logMeta}>
        <AppText token="captionS" color={meta.color}>
          {meta.label}
        </AppText>
        <AppText token="monoS" color={colors.textMuted}>
          {formatLogTime(entry.at)}
        </AppText>
      </View>
      <AppText token="monoM" color={colors.textPrimary}>
        {entry.text}
      </AppText>
      {entry.hex.length > 0 && (
        <AppText token="monoS" color={colors.textMuted}>
          {entry.hex}
        </AppText>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: spacing.l, paddingTop: spacing.l, gap: spacing.l },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
    paddingVertical: 3,
  },
  paramValue: { flexShrink: 1 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginVertical: spacing.s,
  },
  hint: { marginTop: spacing.xs },
  codeRow: { flexDirection: 'row', gap: spacing.s, marginTop: spacing.m },
  codeButton: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.m,
    borderRadius: radius.m,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandGold, 0.4),
    backgroundColor: alpha(colors.brandGold, 0.1),
  },
  pressed: { opacity: 0.7 },
  logHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clearButton: { height: 34, paddingHorizontal: spacing.l },
  logList: { gap: spacing.s, paddingBottom: spacing.xxl },
  logRow: {
    gap: 2,
    padding: spacing.m,
    backgroundColor: colors.bgCard,
    borderRadius: radius.m,
    borderLeftWidth: 3,
  },
  logMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
