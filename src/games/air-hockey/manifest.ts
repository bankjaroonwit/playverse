import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const airHockey: GameManifest = {
  id: 'air-hockey',
  emoji: '🏒',
  name: { th: 'แอร์ฮอกกี้นิ้ว', en: 'Finger Air Hockey' },
  description: {
    th: 'ลากนิ้วคุมแป้นตีลูกให้เข้าประตูฝั่งตรงข้าม มีตัวป่วนโผล่มากวนตลอด เล่นคนเดียวสู้คอม หรือ 2 คนคนละฝั่งจอ ใครยิงครบก่อนชนะ',
    en: 'Drag your paddle and smash the puck into the other goal. Play the computer, or two players at either end of one screen.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 2 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 2 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  settings: [
    {
      id: 'goals',
      label: { th: 'ยิงให้ได้', en: 'Goals to win' },
      options: [opt('5', '5 ลูก', '5 goals'), opt('7', '7 ลูก', '7 goals'), opt('3', '3 ลูก', '3 goals')],
      default: '5',
    },
    {
      id: 'difficulty',
      label: { th: 'ความเก่งของคอม', en: 'Computer level' },
      options: [opt('normal', 'ปกติ', 'Normal'), opt('easy', 'ง่าย', 'Easy'), opt('hard', 'ยาก', 'Hard')],
      default: 'normal',
    },
    {
      id: 'chaos',
      label: { th: 'ตัวป่วน', en: 'Troublemakers' },
      options: [opt('on', 'เปิด', 'On'), opt('off', 'ปิด', 'Off')],
      default: 'on',
    },
  ],
  sessionLengthSec: [60, 480],
  load: () => import('./index'),
};
