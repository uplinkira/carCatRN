/**
 * 设备配对。联调 D1 的主战场。
 *
 * 这一页要能回答三个问题：
 * 1. 蓝牙本身能不能用（权限 / 开关）
 * 2. 扫得到设备吗（扫不到就是固件广播包没带 Service UUID）
 * 3. 连上之后指令通道通了吗
 */
import { Ionicons } from '@expo/vector-icons'
import { Stack, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'

import { BrandButton } from '@/components/buttons/BrandButton'
import { GlassCard } from '@/components/cards/GlassCard'
import { EmptyState } from '@/components/misc/EmptyState'
import { Screen } from '@/components/misc/Screen'
import { StatusDot } from '@/components/misc/StatusDot'
import { AppText } from '@/components/misc/Text'
import { transportInfo } from '@/core/ble'
import { DeviceScanList } from '@/features/pairing/DeviceScanList'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'

export default function PairingScreen() {
  const router = useRouter()
  const connection = useStore((s) => s.connection)
  const discovered = useStore((s) => s.discovered)
  const transportKind = useStore((s) => s.transportKind)
  const transport = transportInfo(transportKind)
  const isWeb = transportKind === 'web'
  const startScan = useStore((s) => s.startScan)
  const stopScan = useStore((s) => s.stopScan)
  const connectDevice = useStore((s) => s.connectDevice)
  const disconnectDevice = useStore((s) => s.disconnectDevice)
  const ensureDevice = useStore((s) => s.ensureDevice)

  const scanning = connection.status === 'scanning'
  const connected = connection.status === 'ready' || connection.status === 'connected'
  const blocked =
    connection.status === 'poweredOff' ||
    connection.status === 'unauthorized' ||
    connection.status === 'unsupported'

  // 蓝牙在这里才初始化 —— 首页/相册/香水都不需要它，
  // 用户想先逛逛就不该被弹权限框，更不该被卡住。
  useEffect(() => {
    ensureDevice()
  }, [ensureDevice])

  // 离开页面时停掉扫描：BLE 扫描很耗电，忘了停是最常见的续航问题
  useEffect(() => {
    return () => {
      void stopScan()
    }
  }, [stopScan])

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: '设备配对', ...headerStyle }} />
      <Screen scroll>
        <GlassCard>
          <View style={styles.statusHeader}>
            <AppText token="labelL">连接状态</AppText>
            <StatusDot status={connection.status} />
          </View>
          <AppText token="bodyS" color={colors.textSecondary} style={styles.summary}>
            {connection.summary}
          </AppText>

          {!transport.isReal && (
            <View style={styles.mockBanner}>
              <Ionicons name="flask-outline" size={14} color={colors.statusWarning} />
              <AppText token="captionM" color={colors.statusWarning} style={styles.flex}>
                {transport.description}
              </AppText>
            </View>
          )}

          {isWeb && (
            <View style={styles.webBanner}>
              <Ionicons name="globe-outline" size={14} color={colors.brandGold} />
              <AppText token="captionM" color={colors.brandGold} style={styles.flex}>
                浏览器模式：点「选择设备」会弹出浏览器自带的设备选择器，网页看不到附近设备列表，
                也读不到信号强度。这是 Web Bluetooth 的限制。
              </AppText>
            </View>
          )}
        </GlassCard>

        {blocked ? (
          <EmptyState icon="warning-outline" title="蓝牙不可用" description={connection.summary} />
        ) : (
          <>
            <View style={styles.actions}>
              <BrandButton
                label={
                  scanning ? (isWeb ? '等待选择...' : '搜索中...') : isWeb ? '选择设备' : '搜索设备'
                }
                loading={scanning}
                disabled={connected}
                onPress={() => void startScan()}
                style={styles.flex}
              />
              {connected && (
                <BrandButton
                  label="断开"
                  variant="ghost"
                  onPress={() => void disconnectDevice()}
                  style={styles.flex}
                />
              )}
            </View>

            {discovered.length > 0 ? (
              <DeviceScanList
                devices={discovered}
                connectingId={connection.status === 'connecting' ? connection.deviceId : null}
                onSelect={(id) => void connectDevice(id)}
              />
            ) : (
              !scanning && (
                <EmptyState
                  icon="bluetooth-outline"
                  title={isWeb ? '还没有选择设备' : '还没有搜索到设备'}
                  description={
                    isWeb
                      ? '确认 HaQimi 已上电，点上方「选择设备」，在浏览器弹窗里选中它'
                      : '确认 HaQimi 已上电并靠近手机，然后点上方「搜索设备」'
                  }
                />
              )
            )}
          </>
        )}

        <GlassCard>
          <AppText token="labelL">扫不到设备？</AppText>
          <View style={styles.tips}>
            <Tip text="设备是否已上电，指示灯是否在闪" />
            <Tip text="固件必须把 Service UUID 放在主广播包（AdvData）里，只放 scan response 的话 iOS 永远扫不到" />
            <Tip text="Android 11 及以下需要定位权限才能扫描蓝牙" />
            <Tip text="设备是否已被其他手机连着（BLE 同一时刻只能连一台）" />
            {isWeb && (
              <>
                <Tip text="网页必须是 https:// 或 localhost，http 页面下浏览器不提供蓝牙能力" />
                <Tip text="Safari 与 iOS 上的所有浏览器都不支持 Web Bluetooth，请改用手机 App" />
                <Tip text="Chrome 可打开 chrome://bluetooth-internals 查看底层扫描情况" />
              </>
            )}
          </View>
          <BrandButton
            label="打开 BLE 调试页"
            variant="ghost"
            onPress={() => router.push('/device/ble-debug')}
            style={styles.debugButton}
          />
        </GlassCard>
      </Screen>
    </>
  )
}

function Tip({ text }: { text: string }) {
  return (
    <View style={styles.tip}>
      <AppText token="captionM" color={colors.textMuted}>
        ·
      </AppText>
      <AppText token="captionM" color={colors.textMuted} style={styles.flex}>
        {text}
      </AppText>
    </View>
  )
}

export const headerStyle = {
  headerStyle: { backgroundColor: colors.bgDeep },
  headerTintColor: colors.textPrimary,
  headerShadowVisible: false,
} as const

const styles = StyleSheet.create({
  statusHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summary: { marginTop: spacing.s },
  mockBanner: {
    flexDirection: 'row',
    gap: spacing.s,
    marginTop: spacing.m,
    padding: spacing.m,
    borderRadius: radius.m,
    backgroundColor: alpha(colors.statusWarning, 0.12),
  },
  webBanner: {
    flexDirection: 'row',
    gap: spacing.s,
    marginTop: spacing.m,
    padding: spacing.m,
    borderRadius: radius.m,
    backgroundColor: alpha(colors.brandGold, 0.1),
  },
  actions: { flexDirection: 'row', gap: spacing.m },
  flex: { flex: 1 },
  tips: { gap: spacing.s, marginTop: spacing.m },
  tip: { flexDirection: 'row', gap: spacing.s },
  debugButton: { marginTop: spacing.l },
})
