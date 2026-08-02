/** 用户、皮肤、引导状态。 */
import type { StateCreator } from 'zustand'

import { StorageKey, readBool, readString, writeBool, writeString } from '@/core/storage'
import {
  DEVICE_SKINS,
  deviceSkinSchema,
  type ChatMessage,
  type DeviceSkin,
  type User,
} from '@/models'
import { mockConversation, mockUser } from '@/mock'

import type { Store } from './index'

function readSkin(): DeviceSkin {
  const parsed = deviceSkinSchema.safeParse(readString(StorageKey.deviceSkin))
  return parsed.success ? parsed.data : 'Sky'
}

export interface UserSlice {
  user: User
  skin: DeviceSkin
  onboardingDone: boolean
  conversation: ChatMessage[]
  setSkin: (skin: DeviceSkin) => void
  completeOnboarding: () => void
  availableSkins: readonly DeviceSkin[]
}

export const createUserSlice: StateCreator<Store, [], [], UserSlice> = (set) => ({
  user: mockUser,
  skin: readSkin(),
  onboardingDone: readBool(StorageKey.onboardingDone),
  conversation: mockConversation,
  availableSkins: DEVICE_SKINS,

  setSkin: (skin) => {
    writeString(StorageKey.deviceSkin, skin)
    set((state) => ({ skin, device: { ...state.device, skin } }))
  },

  completeOnboarding: () => {
    writeBool(StorageKey.onboardingDone, true)
    set({ onboardingDone: true })
  },
})
