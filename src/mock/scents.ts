/** Mock 香方库。1:1 迁移自 Mock/MockScentLibrary.swift，文案一字不改。 */
import type { LibraryScent } from '@/models'

export const mockScentLibrary: LibraryScent[] = [
  {
    id: 'scent_1',
    name: '海岸黄昏',
    family: '海洋',
    description: '夕阳下的海风，带着盐粒与木香',
    season: '夏',
    isRecommended: true,
  },
  {
    id: 'scent_2',
    name: '晨间咖啡',
    family: '美食',
    description: '烘焙咖啡豆的温暖，唤醒清晨',
    season: '全年',
    isRecommended: true,
  },
  {
    id: 'scent_3',
    name: '初春樱花',
    family: '花香',
    description: '樱花盛开时的甜柔气息',
    season: '春',
    isRecommended: false,
  },
  {
    id: 'scent_4',
    name: '深山松针',
    family: '木质',
    description: '高山松林，清冽而深邃',
    season: '冬',
    isRecommended: false,
  },
  {
    id: 'scent_5',
    name: '地中海夏夜',
    family: '柑橘',
    description: '柠檬与夜茉莉的地中海记忆',
    season: '夏',
    isRecommended: true,
  },
  {
    id: 'scent_6',
    name: '雨后草地',
    family: '草本',
    description: '雨水浸润泥土与青草的清新',
    season: '秋',
    isRecommended: false,
  },
  {
    id: 'scent_7',
    name: '东方香料',
    family: '东方',
    description: '肉桂、丁香与乳香的神秘融合',
    season: '冬',
    isRecommended: false,
  },
  {
    id: 'scent_8',
    name: '蜜桃花园',
    family: '果香',
    description: '熟透蜜桃在正午阳光下的香甜',
    season: '夏',
    isRecommended: true,
  },
]
