/** 订阅。1:1 迁移自 Models/Subscription.swift */
import { z } from 'zod'

export const SUBSCRIPTION_TIERS = ['免费版', '月度会员', '季度会员', '年度会员'] as const

export const subscriptionTierSchema = z.enum(SUBSCRIPTION_TIERS)
export type SubscriptionTier = z.infer<typeof subscriptionTierSchema>

export const tierPrice: Record<SubscriptionTier, string> = {
  免费版: '¥0',
  月度会员: '¥39/月',
  季度会员: '¥99/季',
  年度会员: '¥298/年',
}

/** Infinity 表示不限量（Swift 版是 Int.max） */
export const tierCardLimit: Record<SubscriptionTier, number> = {
  免费版: 30,
  月度会员: 300,
  季度会员: 300,
  年度会员: Number.POSITIVE_INFINITY,
}

export const tierFeatures: Record<SubscriptionTier, string[]> = {
  免费版: ['保存30张气味卡', '基础AI调香'],
  月度会员: ['保存300张气味卡', 'AI智能推荐', '气味地图', '远程复现'],
  季度会员: ['保存300张气味卡', 'AI智能推荐', '气味地图', '远程复现', '社交分享'],
  年度会员: ['无限气味卡', '全功能开放', '优先客服', '定制香方'],
}

export const subscriptionSchema = z.object({
  tier: subscriptionTierSchema,
  /** ISO 8601 */
  expiresAt: z.string(),
})

export type Subscription = z.infer<typeof subscriptionSchema>

export function isSubscriptionActive(sub: Subscription | null): boolean {
  if (!sub) return false
  return new Date(sub.expiresAt).getTime() > Date.now()
}
