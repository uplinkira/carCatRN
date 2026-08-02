/**
 * 带令牌的文本组件。
 *
 * 存在的意义：强制所有文字走 typography 令牌，不许在业务代码里写 fontSize。
 * 用法：<AppText token="displayL" color={colors.brandGold}>标题</AppText>
 */
import { Text as RNText, StyleSheet, type TextProps } from 'react-native'

import { colors, typography, type TypographyToken } from '@/theme'

interface Props extends TextProps {
  token?: TypographyToken
  color?: string
}

export function AppText({ token = 'bodyM', color = colors.textPrimary, style, ...rest }: Props) {
  return <RNText {...rest} style={[typography[token], { color }, style]} />
}

export const textStyles = StyleSheet.create({
  center: { textAlign: 'center' },
})
