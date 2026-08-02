/**
 * 行车场景类型。1:1 迁移自 Models/SceneType.swift
 *
 * Swift 版用 SF Symbols，RN 没有，改用 Ionicons（随 expo 自带的 @expo/vector-icons）。
 */
import type { ComponentProps } from 'react'
import type { Ionicons } from '@expo/vector-icons'
import { z } from 'zod'

export const SCENE_TYPES = [
  '高速行驶',
  '城市道路',
  '山间公路',
  '滨海公路',
  '露营',
  '停车等待',
  '隧道',
  '未知场景',
] as const

export const sceneTypeSchema = z.enum(SCENE_TYPES)
export type SceneType = z.infer<typeof sceneTypeSchema>

type IoniconName = ComponentProps<typeof Ionicons>['name']

export const sceneIcon: Record<SceneType, IoniconName> = {
  高速行驶: 'car-sport-outline',
  城市道路: 'business-outline',
  山间公路: 'triangle-outline',
  滨海公路: 'water-outline',
  露营: 'bonfire-outline',
  停车等待: 'pause-circle-outline',
  隧道: 'remove-circle-outline',
  未知场景: 'location-outline',
}
