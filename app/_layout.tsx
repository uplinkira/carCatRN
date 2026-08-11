/**
 * 根布局。
 *
 * 这里做三件事，缺一不可：
 * 1. 挂 GestureHandlerRootView（不挂的话所有手势静默失效）
 * 2. 注册全局清理
 * 3. 统一深色主题与状态栏
 *
 * ⚠️ **这里绝对不能碰蓝牙。**
 *
 * 之前的写法是启动时就 initDevice() 创建 BleManager，有两个后果：
 * - 一抛异常，后面的 hideAsync() 就执行不到，App 永远卡在启动图上
 * - iOS 上创建 CBCentralManager 会立刻弹蓝牙权限框，一进 App 就弹很唐突
 *
 * 现在改成懒加载：蓝牙只在用户真正需要时（进配对页 / 按喷香键）才初始化。
 * 没有设备、拒绝权限、原生模块异常，都不影响进 App 看相册和香水。
 */
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { useStore } from '@/store'
import { colors } from '@/theme'

// 启动图的兜底：万一下面的 hideAsync 因为任何原因没跑到，
// 3 秒后也强制关掉，绝不让用户对着启动图干等。
void SplashScreen.preventAutoHideAsync().catch(() => {})
setTimeout(() => {
  void SplashScreen.hideAsync().catch(() => {})
}, 3000)

export default function RootLayout() {
  const initDevice = useStore((s) => s.initDevice)

  useEffect(() => {
    let cleanup: (() => void) | undefined
    try {
      cleanup = initDevice()
    } catch (error) {
      console.warn('[app] 初始化失败，已跳过', error)
    } finally {
      // 无论如何都要关掉启动图
      void SplashScreen.hideAsync().catch(() => {})
    }
    return cleanup
  }, [initDevice])

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bgDeep }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bgDeep },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="capture"
            options={{ presentation: 'fullScreenModal', animation: 'fade' }}
          />
          <Stack.Screen name="companion" options={{ presentation: 'modal' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
