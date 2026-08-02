/** 首启动引导。对应 Swift 版 Features/Onboarding/OnboardingView.swift */
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

import { BrandButton } from '@/components/buttons/BrandButton'
import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import { heroImage } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'

const SLIDES = [
  {
    title: '智能陪伴',
    body: 'HaQimi 坐在你的车里，读懂每一段路的心情',
    image: heroImage.Sunset,
  },
  {
    title: 'AI 场景识别',
    body: '滨海公路、山间隧道、城市清晨 —— 它知道此刻该是什么味道',
    image: heroImage.Sky,
  },
  {
    title: '气味记忆',
    body: '把风景存成一张会呼吸的卡片，随时重放当时的香',
    image: heroImage.Sunset,
  },
] as const

export default function OnboardingScreen() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const completeOnboarding = useStore((s) => s.completeOnboarding)
  const [index, setIndex] = useState(0)

  const slide = SLIDES[index] ?? SLIDES[0]
  const isLast = index === SLIDES.length - 1

  function next() {
    if (isLast) {
      completeOnboarding()
      router.replace('/(tabs)/home')
      return
    }
    setIndex((i) => i + 1)
  }

  return (
    <Screen>
      <View style={styles.body}>
        <Animated.View key={index} entering={FadeIn.duration(320)} style={styles.slide}>
          <Image
            source={slide.image}
            style={[styles.image, { width: width - spacing.xl * 2 }]}
            contentFit="cover"
            transition={260}
          />
          <AppText token="displayL" style={styles.center}>
            {slide.title}
          </AppText>
          <AppText token="bodyM" color={colors.textSecondary} style={styles.center}>
            {slide.body}
          </AppText>
        </Animated.View>

        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <View key={s.title} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        <View style={styles.actions}>
          <BrandButton label={isLast ? '开始使用' : '下一步'} onPress={next} />
          {!isLast && (
            <BrandButton
              label="跳过"
              variant="ghost"
              onPress={() => {
                completeOnboarding()
                router.replace('/(tabs)/home')
              }}
            />
          )}
        </View>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    justifyContent: 'space-between',
  },
  slide: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.l },
  image: { height: 280, borderRadius: radius.xxl },
  center: { textAlign: 'center' },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.s,
    paddingVertical: spacing.xl,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.brandCream, 0.25),
  },
  dotActive: { backgroundColor: colors.brandGold, width: 18 },
  actions: { gap: spacing.m },
})
