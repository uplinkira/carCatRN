import type { ExpoConfig } from 'expo/config'

/**
 * 气味相册 · carCatRN
 *
 * 权限说明集中在这里，不手改原生工程（ios/ android/ 都由 prebuild 生成）。
 * 改完权限后必须重新 `expo prebuild --clean` 并重新出 dev build，热更新不生效。
 */
const config: ExpoConfig = {
  name: '气味相册',
  slug: 'carcatrn',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'haqimi',
  userInterfaceStyle: 'dark',
  newArchEnabled: true,

  icon: './assets/icon.png',
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#FAF9F6',
  },

  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.haqimi.carcatrn',
    infoPlist: {
      // BLE —— 缺任何一条，App 一调用蓝牙就会直接崩溃
      NSBluetoothAlwaysUsageDescription:
        '气味相册通过蓝牙连接 HaQimi 设备，用于配对、查看状态和发送喷香指令。',
      NSBluetoothPeripheralUsageDescription: '气味相册需要使用蓝牙发现并连接附近的 HaQimi 设备。',
      NSCameraUsageDescription: '气味相册需要访问摄像头，用于拍摄场景照片以生成气味记忆卡片。',
      NSLocationWhenInUseUsageDescription: '气味相册记录气味发生的位置，让您的记忆更完整。',
      NSMicrophoneUsageDescription: '气味相册需要麦克风来唤醒 HaQimi 语音助手。',
      NSPhotoLibraryUsageDescription: '保存与选择气味记忆卡片的配图。',
      UIBackgroundModes: ['bluetooth-central'],
    },
  },

  android: {
    package: 'com.haqimi.carcatrn',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#FAF9F6',
    },
    permissions: [
      // Android 12+ 的新蓝牙权限模型
      'android.permission.BLUETOOTH_SCAN',
      'android.permission.BLUETOOTH_CONNECT',
      // Android 11 及以下：BLE 扫描强制要求定位权限
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.CAMERA',
      'android.permission.RECORD_AUDIO',
    ],
  },

  web: {
    bundler: 'metro',
    // SPA 而非静态导出：expo-router 的动态路由 /memory/[id] 在静态导出下
    // 需要为每个 id 预生成页面，本地相册是运行时数据，做不到。
    output: 'single',
    favicon: './assets/icon.png',
  },

  plugins: [
    'expo-router',
    'expo-dev-client',
    [
      'react-native-ble-plx',
      {
        isBackgroundEnabled: true,
        modes: ['central'],
        bluetoothAlwaysPermission:
          '气味相册通过蓝牙连接 HaQimi 设备，用于配对、查看状态和发送喷香指令。',
      },
    ],
    [
      'expo-build-properties',
      {
        ios: { deploymentTarget: '15.1' },
        android: {
          minSdkVersion: 24,
          compileSdkVersion: 35,
          targetSdkVersion: 35,
          // ⚠️ 必须显式钉住 Kotlin 版本，否则安卓 release 构建会失败。
          // 原因：RN 模板里 classpath('org.jetbrains.kotlin:kotlin-gradle-plugin')
          // 没写版本号，实际解析成 1.9.24；而 expo-modules-core 按
          // rootProject.ext.kotlinVersion(=1.9.25) 选了 Compose 编译器 1.5.15。
          // 两者不匹配 → :expo-modules-core:compileReleaseKotlin 直接报错。
          // 设了这个值，expo-build-properties 会把 classpath 改写成带版本的形式。
          kotlinVersion: '1.9.25',
        },
      },
    ],
    ['expo-camera', { cameraPermission: '拍摄场景照片以生成气味记忆卡片。' }],
    // 按 CPU 架构拆分 APK：单包 154MB → 每架构约 45MB
    './plugins/withAbiSplit',
    ['expo-location', { locationAlwaysAndWhenInUsePermission: '记录气味发生的位置。' }],
  ],

  experiments: {
    typedRoutes: true,
  },
}

export default config
