/** 捕捉流程状态。动画在 P4 补，这里先把状态流转跑通。 */
import type { StateCreator } from 'zustand'

import {
  chooseFamily,
  isTerminal,
  nextStep,
  STEP_DURATION,
  type CaptureStep,
} from '@/features/capture/captureMachine'
import type { Memory, ScentFamily } from '@/models'
import { makeRecipe } from '@/mock'
import { haptic } from '@/theme'
import { makeId } from '@/utils/id'

import type { Store } from './index'

export interface CaptureSlice {
  captureStep: CaptureStep
  /** AI 这轮选中的香调 */
  captureFamily: ScentFamily
  /** 流程走完生成的卡片，用户确认后才真正入库 */
  captureDraft: Memory | null

  startCapture: () => void
  advanceCapture: () => void
  cancelCapture: () => void
  /** 把草稿存进相册，返回新卡片 id */
  commitCapture: () => string | null
}

let stepTimer: ReturnType<typeof setTimeout> | null = null

function clearTimer(): void {
  if (stepTimer) {
    clearTimeout(stepTimer)
    stepTimer = null
  }
}

export const createCaptureSlice: StateCreator<Store, [], [], CaptureSlice> = (set, get) => ({
  captureStep: 'idle',
  captureFamily: '海洋',
  captureDraft: null,

  startCapture: () => {
    clearTimer()
    haptic.medium()
    const family = chooseFamily(Date.now())
    set({ captureStep: 'wakeup', captureFamily: family, captureDraft: null })
    get().advanceCapture()
  },

  advanceCapture: () => {
    clearTimer()
    const current = get().captureStep
    const duration = STEP_DURATION[current]
    if (duration <= 0) return

    stepTimer = setTimeout(() => {
      const step = nextStep(get().captureStep)
      set({ captureStep: step })

      // 走到喷香这步时真的发指令 —— 演示里这是唯一让硬件动起来的地方
      if (step === 'spraying') {
        void get().sprayFamily(get().captureFamily)
      }

      if (step === 'result') {
        haptic.success()
        set({ captureDraft: buildDraft(get().captureFamily) })
        return
      }
      if (!isTerminal(step)) get().advanceCapture()
    }, duration)
  },

  cancelCapture: () => {
    clearTimer()
    set({ captureStep: 'idle', captureDraft: null })
  },

  commitCapture: () => {
    const draft = get().captureDraft
    if (!draft) return null
    get().addMemory(draft)
    clearTimer()
    set({ captureStep: 'idle', captureDraft: null })
    return draft.id
  },
})

function buildDraft(family: ScentFamily): Memory {
  const now = new Date()
  const id = makeId('memory')
  return {
    id,
    title: `${family}时刻`,
    subtitle: `${now.getFullYear()} · 此刻 · 城市道路`,
    date: now.toISOString(),
    recipe: { ...makeRecipe(`${family}时刻`, family), id: makeId('recipe') },
    emotion: '愉悦',
    sceneType: '城市道路',
    locationName: '当前位置',
    coordinate: null,
    imageName: 'Hero/Sunset',
    isLivePhoto: false,
    kmDriven: 0,
    replayCount: 0,
  }
}
