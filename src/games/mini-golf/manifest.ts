import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const miniGolf: GameManifest = {
  id: 'mini-golf',
  emoji: '⛳',
  name: { th: 'มินิกอล์ฟนิ้ว', en: 'Finger Mini Golf' },
  description: {
    th: 'ลากนิ้วถอยหลังแล้วปล่อยตีลูกให้ลงหลุม หลบน้ำ ทราย กังหัน มีตัวป่วนโผล่มากวน เล่นคนเดียวหรือผลัดกันตีบนสนามเดียวกัน ลูกชนกันได้ ตีน้อยไม้สุดชนะ',
    en: 'Pull back and let go to putt. Dodge water, sand and windmills while troublemakers pop up. Play alone or take turns on one course where balls knock each other. Fewest strokes wins.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 6 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  settings: [
    {
      id: 'holes',
      label: { th: 'จำนวนหลุม', en: 'Holes' },
      options: [opt('6', '6 หลุม', '6 holes'), opt('3', '3 หลุม', '3 holes'), opt('9', '9 หลุม', '9 holes')],
      default: '6',
    },
    {
      id: 'chaos',
      label: { th: 'ตัวป่วน', en: 'Troublemakers' },
      options: [opt('on', 'เปิด', 'On'), opt('off', 'ปิด', 'Off')],
      default: 'on',
    },
  ],
  sessionLengthSec: [90, 900],
  load: () => import('./index'),
};
