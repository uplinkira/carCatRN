/**
 * 根布局。
 *
 * 这里做三件事，缺一不可：
 * 1. 挂 GestureHandlerRootView（不挂的话所有手势静默失效）
 * 2. 订阅 BLE 传输层事件（initDevice），并在卸载时清理
 * 3. 统一深色主题与状态栏
 */
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { useStore } from '@/store'
import { colors } from '@/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const initDevice = useStore((s) => s.initDevice)

  useEffect(() => {
    const cleanup = initDevice()
    void SplashScreen.hideAsync()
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
