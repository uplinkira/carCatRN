/**
 * 4 Tab + 中央悬浮 WakeOrb。
 *
 * WakeOrb 不是 Tab，是浮在 Tab 栏之上的绝对定位按钮 —— 它触发的是全屏 modal，
 * 不是页面切换。做成 Tab 会导致返回栈混乱。
 */
import { Ionicons } from '@expo/vector-icons'
import { Tabs, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { WakeOrb } from '@/components/device/WakeOrb'
import { useStore } from '@/store'
import { alpha, colors, spacing, typography } from '@/theme'

export default function TabsLayout() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const startCapture = useStore((s) => s.startCapture)
  const captureStep = useStore((s) => s.captureStep)

  const barHeight = 58 + insets.bottom

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.brandGold,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: [styles.tabBar, { height: barHeight, paddingBottom: insets.bottom }],
          tabBarLabelStyle: typography.labelS,
          sceneStyle: { backgroundColor: colors.bgDeep },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: '首页',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="album"
          options={{
            title: '相册',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="images-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="scents"
          options={{
            title: '香精',
            // 给中央悬浮按钮留位
            tabBarItemStyle: { marginLeft: 64 },
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="flask-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="me"
          options={{
            title: '我的',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-outline" size={size} color={color} />
            ),
          }}
        />
      </Tabs>

      <View style={[styles.orbWrap, { bottom: insets.bottom + 18 }]} pointerEvents="box-none">
        <WakeOrb
          active={captureStep !== 'idle'}
          onLongPress={() => {
            startCapture()
            router.push('/capture')
          }}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgDeep },
  tabBar: {
    backgroundColor: colors.bgCard,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: alpha(colors.brandCream, 0.08),
    paddingTop: spacing.s,
  },
  orbWrap: {
    position: 'absolute',
    alignSelf: 'center',
    alignItems: 'center',
  },
})
