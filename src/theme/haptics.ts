/**
 * 设计令牌 · 触感反馈。1:1 迁移自 AromaAlbum/Theme/Haptic.swift
 *
 * 全部 fire-and-forget：触感失败（比如设备不支持）不应该影响任何业务流程，
 * 所以这里统一吞掉异常，绝不向上抛。
 */
import * as Haptics from 'expo-haptics'

function fire(run: () => Promise<void>): void {
  void run().catch(() => {
    /* 触感不可用时静默忽略 */
  })
}

export const haptic = {
  light: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  heavy: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  success: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  selection: () => fire(() => Haptics.selectionAsync()),
}
