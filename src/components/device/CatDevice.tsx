/** 设备实拍图。对应 Swift 版 Components/Device/CatDeviceView.swift */
import { Image } from 'expo-image'
import { StyleSheet, View } from 'react-native'

import { deviceSkinImage, type DeviceSkin } from '@/models'
import { alpha, colors, radius } from '@/theme'

interface Props {
  skin: DeviceSkin
  size?: number
  /** 在线时加一圈柔光 */
  glowing?: boolean
}

export function CatDevice({ skin, size = 88, glowing = false }: Props) {
  return (
    <View
      style={[
        styles.root,
        { width: size, height: size, borderRadius: size / 4 },
        glowing && styles.glow,
      ]}
    >
      <Image
        source={deviceSkinImage[skin]}
        style={styles.image}
        contentFit="cover"
        transition={200}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
    backgroundColor: colors.bgGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.1),
  },
  glow: {
    borderColor: alpha(colors.brandGold, 0.55),
    borderWidth: 1,
  },
  image: { width: '100%', height: '100%', borderRadius: radius.l },
})
