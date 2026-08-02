/**
 * BLE 权限。iOS 和 Android 的模型完全不同，这里是唯一的分支点。
 *
 * Android 12 (API 31) 起引入 BLUETOOTH_SCAN / BLUETOOTH_CONNECT 运行时权限；
 * Android 11 及以下没有这两个权限，但 BLE 扫描强制要求 ACCESS_FINE_LOCATION。
 * 搞错这个分支的结果是：扫描不报错，但永远扫不到任何设备。
 */
import { PermissionsAndroid, Platform, type Permission } from 'react-native'

// PermissionsAndroid.PERMISSIONS 的类型是索引签名，在 noUncheckedIndexedAccess 下
// 取出来都是 `Permission | undefined`。这几个常量在 Android 上一定存在，
// 直接写成字面量，既满足类型也免去到处判空。
const BLUETOOTH_SCAN = 'android.permission.BLUETOOTH_SCAN' as Permission
const BLUETOOTH_CONNECT = 'android.permission.BLUETOOTH_CONNECT' as Permission
const ACCESS_FINE_LOCATION = 'android.permission.ACCESS_FINE_LOCATION' as Permission

export interface PermissionResult {
  granted: boolean
  /** 未通过时给用户看的人话 */
  reason: string
}

const OK: PermissionResult = { granted: true, reason: '' }

async function requestAndroid12Plus(): Promise<PermissionResult> {
  const result = await PermissionsAndroid.requestMultiple([BLUETOOTH_SCAN, BLUETOOTH_CONNECT])

  const scan = result[BLUETOOTH_SCAN]
  const connect = result[BLUETOOTH_CONNECT]

  if (scan === 'granted' && connect === 'granted') return OK

  const denied = [
    scan !== 'granted' ? '扫描附近设备' : null,
    connect !== 'granted' ? '连接蓝牙设备' : null,
  ].filter(Boolean)

  return {
    granted: false,
    reason: `需要「${denied.join('」和「')}」权限才能连接 HaQimi，请到系统设置里开启`,
  }
}

async function requestAndroidLegacy(): Promise<PermissionResult> {
  const granted = await PermissionsAndroid.request(ACCESS_FINE_LOCATION, {
    title: '需要定位权限',
    message: 'Android 11 及以下系统要求开启定位权限才能扫描蓝牙设备，不会记录您的位置。',
    buttonPositive: '去开启',
    buttonNegative: '取消',
  })

  if (granted === PermissionsAndroid.RESULTS.GRANTED) return OK
  return {
    granted: false,
    reason: 'Android 11 及以下扫描蓝牙需要定位权限，请到系统设置里开启',
  }
}

/**
 * iOS 没有运行时申请 API —— 第一次调用 BleManager 时系统自动弹窗，
 * 结果通过 BleManager 的 state 反映（unauthorized）。这里直接放行。
 * 前提是 app.config.ts 里配了 NSBluetoothAlwaysUsageDescription，缺了会直接崩。
 */
export async function ensureBlePermissions(): Promise<PermissionResult> {
  if (Platform.OS === 'ios') return OK

  if (Platform.OS === 'android') {
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : 0
    return apiLevel >= 31 ? requestAndroid12Plus() : requestAndroidLegacy()
  }

  return { granted: false, reason: '当前平台不支持蓝牙' }
}
