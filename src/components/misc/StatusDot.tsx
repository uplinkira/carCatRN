/** 连接状态小圆点 + 文案。全 App 只有这一个地方决定"什么状态显示什么颜色"。 */
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/components/misc/Text'
import type { ConnectionStatus } from '@/core/ble'
import { colors, radius, spacing } from '@/theme'

const STATUS_COLOR: Record<ConnectionStatus, string> = {
  ready: colors.statusOnline,
  connected: colors.statusOnline,
  connecting: colors.statusWarning,
  scanning: colors.statusWarning,
  disconnected: colors.textMuted,
  poweredOff: colors.statusError,
  unauthorized: colors.statusError,
  unsupported: colors.textMuted,
  failed: colors.statusError,
}

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  ready: '在线',
  connected: '连接中',
  connecting: '正在连接',
  scanning: '搜索中',
  disconnected: '未连接',
  poweredOff: '蓝牙已关闭',
  unauthorized: '无权限',
  unsupported: '不支持',
  failed: '连接失败',
}

export function statusColor(status: ConnectionStatus): string {
  return STATUS_COLOR[status]
}

interface Props {
  status: ConnectionStatus
  showLabel?: boolean
}

export function StatusDot({ status, showLabel = true }: Props) {
  const tint = STATUS_COLOR[status]
  return (
    <View style={styles.root}>
      <View style={[styles.dot, { backgroundColor: tint }]} />
      {showLabel && (
        <AppText token="labelS" color={tint}>
          {STATUS_LABEL[status]}
        </AppText>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
})
