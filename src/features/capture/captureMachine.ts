/**
 * 捕捉流程状态机（纯逻辑，不含任何 UI 和副作用）。
 *
 * 刻意做成纯函数：这条流程是产品的 wow moment，5 步串行动画最容易出 bug，
 * 把"下一步是什么、什么时候推进"和"怎么画"彻底分开，出问题时能一眼定位。
 * 动画实现是 P4 的事，这个机器现在就可以先跑通。
 */
import { ATOMIZERS } from '@/models'
import type { ScentFamily } from '@/models'

export const CAPTURE_STEPS = [
  'idle',
  'wakeup',
  'liveshot',
  'choosing',
  'spraying',
  'result',
] as const

export type CaptureStep = (typeof CAPTURE_STEPS)[number]

/** 每一步的停留时长（ms）。0 表示等用户操作，不自动推进。 */
export const STEP_DURATION: Record<CaptureStep, number> = {
  idle: 0,
  wakeup: 1800,
  liveshot: 3000, // 3-2-1 倒计时
  choosing: 2600,
  spraying: 2400,
  result: 0, // 停在结果页，等用户点"存入相册"
}

export const STEP_TITLE: Record<CaptureStep, string> = {
  idle: '',
  wakeup: '正在唤醒 HaQimi',
  liveshot: '正在捕捉此刻',
  choosing: 'AI 正在调香',
  spraying: '正在喷香',
  result: '气味卡片已生成',
}

export function nextStep(step: CaptureStep): CaptureStep {
  const index = CAPTURE_STEPS.indexOf(step)
  if (index < 0 || index >= CAPTURE_STEPS.length - 1) return step
  return CAPTURE_STEPS[index + 1] ?? step
}

export function isTerminal(step: CaptureStep): boolean {
  return step === 'result'
}

export function isRunning(step: CaptureStep): boolean {
  return step !== 'idle' && step !== 'result'
}

/** 0..1，用于顶部进度条 */
export function progress(step: CaptureStep): number {
  const index = CAPTURE_STEPS.indexOf(step)
  if (index <= 0) return 0
  return index / (CAPTURE_STEPS.length - 1)
}

/**
 * "AI 选香"这一步的结果。
 * 真 AI 是 P6 的事，现在按场景做确定性挑选 —— 确定性很重要，
 * 演示时同一个场景必须每次都出同一个香，否则讲不清楚。
 */
export function chooseFamily(seed: number): ScentFamily {
  // 只从机器上真的装了的香水里挑，否则走到喷香那步会失败
  const pool = ATOMIZERS
  const picked = pool[Math.abs(seed) % pool.length]
  return picked?.family ?? '海洋'
}
