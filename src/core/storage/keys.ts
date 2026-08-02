/** 存储键。平台无关，native 与 web 两套实现共用。 */
export const StorageKey = {
  memories: 'memories.v1',
  bottles: 'bottles.v1',
  lastDeviceId: 'device.lastId.v1',
  lastDeviceName: 'device.lastName.v1',
  onboardingDone: 'onboarding.done.v1',
  deviceSkin: 'device.skin.v1',
} as const
