/** 设备皮肤选择。对应 Swift 版 Features/Me/SkinPickerView.swift */
import { Ionicons } from '@expo/vector-icons'
import { Stack } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { CatDevice } from '@/components/device/CatDevice'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { deviceSkinName } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'

export default function SkinScreen() {
  const skin = useStore((s) => s.skin)
  const setSkin = useStore((s) => s.setSkin)
  const availableSkins = useStore((s) => s.availableSkins)

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: '设备皮肤',
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      />
      <Screen scroll>
        <View style={styles.preview}>
          <CatDevice skin={skin} size={140} glowing />
          <AppText token="displayM">{deviceSkinName[skin]}</AppText>
        </View>

        <View style={styles.grid}>
          {availableSkins.map((option) => {
            const selected = option === skin
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setSkin(option)}
                style={({ pressed }) => [
                  styles.tile,
                  selected && styles.tileSelected,
                  pressed && styles.pressed,
                ]}
              >
                <CatDevice skin={option} size={64} />
                <AppText token="labelM" color={selected ? colors.brandGold : colors.textSecondary}>
                  {deviceSkinName[option]}
                </AppText>
                {selected && (
                  <Ionicons name="checkmark-circle" size={16} color={colors.brandGold} />
                )}
              </Pressable>
            )
          })}
        </View>
      </Screen>
    </>
  )
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', gap: spacing.l, paddingVertical: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
  tile: {
    width: '47.5%',
    flexGrow: 1,
    alignItems: 'center',
    gap: spacing.s,
    padding: spacing.l,
    borderRadius: radius.l,
    backgroundColor: colors.bgCard,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.06),
  },
  tileSelected: { borderColor: colors.brandGold, backgroundColor: alpha(colors.brandGold, 0.08) },
  pressed: { opacity: 0.75 },
})
