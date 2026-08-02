/** 页面容器：统一深色底 + 安全区。所有屏幕都从它开始。 */
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { colors, spacing } from '@/theme'

interface Props {
  children: ReactNode
  scroll?: boolean
  /** 底部额外留白，避开 Tab 栏和悬浮按钮 */
  bottomInset?: number
  style?: StyleProp<ViewStyle>
}

export function Screen({ children, scroll = false, bottomInset = 0, style }: Props) {
  const insets = useSafeAreaInsets()
  const padding = { paddingTop: insets.top, paddingBottom: insets.bottom + bottomInset }

  if (scroll) {
    return (
      <View style={[styles.root, style]}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, padding]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    )
  }

  return <View style={[styles.root, padding, style]}>{children}</View>
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgDeep,
  },
  scrollContent: {
    paddingHorizontal: spacing.l,
    gap: spacing.l,
  },
})
