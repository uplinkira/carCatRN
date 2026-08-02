/** Mock 用户与对话。1:1 迁移自 Mock/MockUser.swift 与 MockChat.swift，文案一字不改。 */
import type { ChatMessage, User } from '@/models'
import { monthsAgo, yearsFromNow } from '@/utils/date'

export const mockUser: User = {
  id: 'user_mock',
  nickname: 'Yaqi',
  avatarName: 'person-circle',
  totalCards: 47,
  totalKm: 3842,
  joinDate: monthsAgo(6),
  subscription: {
    tier: '年度会员',
    expiresAt: yearsFromNow(1),
  },
}

export const mockConversation: ChatMessage[] = [
  {
    id: 'chat_1',
    text: 'HaQimi，我现在在海边公路上，帮我推荐一个香调',
    isUser: true,
    timestamp: new Date().toISOString(),
  },
  {
    id: 'chat_2',
    text: '检测到您正在滨海公路行驶 🌊\n\n为您推荐「海岸黄昏」配方：\n前调：海盐 + 柠檬 · 中调：雪松 · 后调：琥珀\n\n这个香调能强化海风记忆，让每次回味都像身临其境。要现在喷一次吗？',
    isUser: false,
    timestamp: new Date().toISOString(),
  },
  {
    id: 'chat_3',
    text: '好的，就这个',
    isUser: true,
    timestamp: new Date().toISOString(),
  },
  {
    id: 'chat_4',
    text: '正在调配「海岸黄昏」✨\n预计喷香时长：8 秒\n\n💡 小贴士：这次的气味卡片将自动标记为「滨海公路」场景，并保存当前位置。',
    isUser: false,
    timestamp: new Date().toISOString(),
  },
]
