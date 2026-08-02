/** 设备皮肤。1:1 迁移自 Models/DeviceSkin.swift */
import type { ImageSourcePropType } from 'react-native'
import { z } from 'zod'

export const DEVICE_SKINS = ['Black', 'Orange', 'Cream', 'Lavender', 'Sky'] as const

export const deviceSkinSchema = z.enum(DEVICE_SKINS)
export type DeviceSkin = z.infer<typeof deviceSkinSchema>

export const deviceSkinName: Record<DeviceSkin, string> = {
  Black: '暗夜黑',
  Orange: '橘焰橙',
  Cream: '奶油白',
  Lavender: '薰衣紫',
  Sky: '天空蓝',
}

/**
 * RN 的 require 必须是静态字面量，不能拼字符串，所以只能穷举成一张表。
 * 图片来自 catCariOS/image/，见 assets/README.md 的对应关系。
 */
export const deviceSkinImage: Record<DeviceSkin, ImageSourcePropType> = {
  Black: require('../../assets/images/cat-black.jpg'),
  Orange: require('../../assets/images/cat-orange.jpg'),
  Cream: require('../../assets/images/cat-cream.jpg'),
  Lavender: require('../../assets/images/cat-lavender.jpg'),
  Sky: require('../../assets/images/cat-sky.jpg'),
}

export const heroImage = {
  Sunset: require('../../assets/images/hero-sunset.jpg') as ImageSourcePropType,
  Sky: require('../../assets/images/hero-sky.jpg') as ImageSourcePropType,
} as const

export type HeroImageKey = keyof typeof heroImage
