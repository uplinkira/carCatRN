/**
 * 设备拍照。
 *
 * 通过 BLE 从设备取回照片，协议见根目录的 ble_photo_protocol.md。
 *
 * 这一页要把「传输中」表达清楚：BLE 传一张清晰图要 1~4 秒，
 * 期间必须有明确的进度和可取消的入口，否则用户不知道是在传还是卡了。
 */
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { BrandButton } from '@/components/buttons/BrandButton'
import { GlassCard } from '@/components/cards/GlassCard'
import { Screen } from '@/components/misc/Screen'
import { StatusDot } from '@/components/misc/StatusDot'
import { AppText } from '@/components/misc/Text'
import { PHOTO_PRESETS, PRESET_LABEL, type PhotoPreset } from '@/core/ble/photoProtocol'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'

export default function PhotoScreen() {
  const connection = useStore((s) => s.connection)
  const photo = useStore((s) => s.photo)
  const photoUri = useStore((s) => s.photoUri)
  const photoSupported = useStore((s) => s.photoSupported)
  const requestPhoto = useStore((s) => s.requestPhoto)
  const cancelPhoto = useStore((s) => s.cancelPhoto)
  const ensureDevice = useStore((s) => s.ensureDevice)

  useEffect(() => {
    ensureDevice()
  }, [ensureDevice])

  const busy =
    photo.phase === 'requesting' || photo.phase === 'receiving' || photo.phase === 'repairing'
  const connected = connection.status === 'ready'

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: '设备拍照',
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      />
      <Screen scroll>
        <GlassCard>
          <View style={styles.statusRow}>
            <AppText token="labelL">设备状态</AppText>
            <StatusDot status={connection.status} />
          </View>
          <AppText token="captionM" color={colors.textMuted} style={styles.hint}>
            {connected
              ? photoSupported
                ? '图片通道已就绪'
                : '固件未提供图片特征，拍照不可用'
              : '请先在「设备配对」里连接设备'}
          </AppText>
        </GlassCard>

        {/* 预览区：没图时占位，避免拿到图的瞬间页面跳动 */}
        <View style={styles.preview}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.image} contentFit="contain" />
          ) : (
            <View style={styles.placeholder}>
              <Ionicons
                name={busy ? 'cloud-download-outline' : 'camera-outline'}
                size={40}
                color={colors.textMuted}
              />
              <AppText token="captionM" color={colors.textMuted}>
                {busy ? photo.message : '还没有照片'}
              </AppText>
            </View>
          )}
        </View>

        {busy && (
          <GlassCard>
            <View style={styles.progressHeader}>
              <AppText token="labelM">{photo.message}</AppText>
              <AppText token="monoS" color={colors.brandGold}>
                {Math.round(photo.progress * 100)}%
              </AppText>
            </View>

            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(2, photo.progress * 100)}%` }]} />
            </View>

            <AppText token="captionS" color={colors.textMuted} style={styles.hint}>
              {photo.receivedChunks}/{photo.totalChunks} 块
              {photo.dimensions ? ` · ${photo.dimensions}` : ''}
              {photo.bytes > 0 ? ` · ${Math.round(photo.bytes / 1024)} KB` : ''}
            </AppText>

            <BrandButton label="取消" variant="ghost" onPress={cancelPhoto} style={styles.cancel} />
          </GlassCard>
        )}

        {photo.phase === 'failed' && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={15} color={colors.statusError} />
            <AppText token="captionM" color={colors.statusError} style={styles.flex}>
              {photo.message}
            </AppText>
          </View>
        )}

        <View style={styles.presets}>
          <AppText token="labelL">拍照</AppText>
          {PHOTO_PRESETS.map((preset) => (
            <PresetRow
              key={preset}
              preset={preset}
              disabled={busy || !connected}
              onPress={() => void requestPhoto(preset)}
            />
          ))}
        </View>

        <AppText token="captionS" color={colors.textMuted}>
          分辨率越高越慢。BLE 在 MTU 517 下约 30 KB/s，高清约 2~4 秒。
          实际速度取决于固件是否协商了大 MTU 与 2M PHY，见 ble_photo_protocol.md。
        </AppText>
      </Screen>
    </>
  )
}

function PresetRow({
  preset,
  disabled,
  onPress,
}: {
  preset: PhotoPreset
  disabled: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.presetRow,
        disabled && styles.dimmed,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name="camera-outline" size={17} color={colors.brandGold} />
      <AppText token="bodyM" style={styles.flex}>
        {PRESET_LABEL[preset]}
      </AppText>
      <AppText token="monoS" color={colors.textMuted}>
        {preset}
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { marginTop: spacing.s },
  flex: { flex: 1 },
  preview: {
    height: 240,
    borderRadius: radius.xl,
    backgroundColor: colors.bgCard,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.s },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  track: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.brandCream, 0.1),
    overflow: 'hidden',
    marginTop: spacing.m,
  },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.brandGold },
  cancel: { marginTop: spacing.l },
  errorBox: {
    flexDirection: 'row',
    gap: spacing.s,
    padding: spacing.m,
    borderRadius: radius.m,
    backgroundColor: alpha(colors.statusError, 0.12),
  },
  presets: { gap: spacing.s },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.l,
    borderRadius: radius.l,
    backgroundColor: colors.bgCard,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.06),
  },
  dimmed: { opacity: 0.4 },
  pressed: { opacity: 0.75 },
})
