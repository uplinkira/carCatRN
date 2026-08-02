/** 入口：按引导完成状态决定去向。 */
import { Redirect } from 'expo-router'

import { useStore } from '@/store'

export default function Index() {
  const onboardingDone = useStore((s) => s.onboardingDone)
  return <Redirect href={onboardingDone ? '/(tabs)/home' : '/(onboarding)'} />
}
