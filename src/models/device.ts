/** 设备。1:1 迁移自 Models/Device.swift */
import { z } from 'zod'

import { deviceSkinSchema } from './deviceSkin'

export const deviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  skin: deviceSkinSchema,
  isOnline: z.boolean(),
  /** 0..1 */
  batteryLevel: z.number().min(0).max(1),
  /** 0..4 */
  wifiStrength: z.number().int().min(0).max(4),
  currentRecipeId: z.string().nullable(),
  totalKmDriven: z.number().nonnegative(),
  firmwareVersion: z.string(),
  serialNumber: z.string(),
})

export type Device = z.infer<typeof deviceSchema>
