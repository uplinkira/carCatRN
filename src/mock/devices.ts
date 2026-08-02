/**
 * Mock 设备。1:1 迁移自 Mock/MockDevice.swift。
 *
 * 默认 isOnline: false —— 这是刻意的。设备真实状态只能来自 BLE，
 * Mock 里写成在线会让 UI 伪装成已连接，联调时误导人。
 */
import type { Device } from '@/models'

export const mockDevice: Device = {
  id: 'device_mock',
  name: '我的哈气咪',
  skin: 'Sky',
  isOnline: false,
  batteryLevel: 0.78,
  wifiStrength: 0,
  currentRecipeId: null,
  totalKmDriven: 3842,
  firmwareVersion: '1.2.3',
  serialNumber: '未连接',
}
