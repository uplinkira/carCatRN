/**
 * AI 对话。对应 Swift 版 Features/Companion/AICompanionSheet.swift
 *
 * 当前是假态脚本（Mock 对话）。真实 AI 调香需要后端（P6），
 * 在那之前不做假的流式输出 —— 演示时被追问会很难解释。
 */
import { Stack } from 'expo-router'
import { FlatList, StyleSheet, View } from 'react-native'

import { Screen } from '@/components/misc/Screen'
import { AppText } from '@/components/misc/Text'
import type { ChatMessage } from '@/models'
import { useStore } from '@/store'
import { alpha, colors, radius, spacing } from '@/theme'

export default function CompanionScreen() {
  const conversation = useStore((s) => s.conversation)

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'HaQimi',
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      />
      <Screen>
        <FlatList
          data={conversation}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <Bubble message={item} />}
          showsVerticalScrollIndicator={false}
        />
        <AppText token="captionS" color={colors.textMuted} style={styles.notice}>
          对话为预设脚本，真实 AI 调香需要后端支持（P6）
        </AppText>
      </Screen>
    </>
  )
}

function Bubble({ message }: { message: ChatMessage }) {
  return (
    <View style={[styles.bubbleRow, message.isUser && styles.bubbleRowUser]}>
      <View style={[styles.bubble, message.isUser ? styles.bubbleUser : styles.bubbleBot]}>
        <AppText token="bodyM" color={message.isUser ? colors.bgDeep : colors.textPrimary}>
          {message.text}
        </AppText>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  list: { padding: spacing.l, gap: spacing.m },
  bubbleRow: { flexDirection: 'row' },
  bubbleRowUser: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '84%', padding: spacing.m, borderRadius: radius.l },
  bubbleUser: { backgroundColor: colors.brandGold, borderBottomRightRadius: radius.xs },
  bubbleBot: {
    backgroundColor: colors.bgGlass,
    borderBottomLeftRadius: radius.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(colors.brandCream, 0.08),
  },
  notice: { textAlign: 'center', paddingBottom: spacing.l },
})
