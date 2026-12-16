import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const wordSearch: GameManifest = {
  id: 'word-search',
  emoji: '🔍',
  name: { th: 'ค้นหาคำศัพท์', en: 'Word Search' },
  description: {
    th: 'หาคำที่ซ่อนอยู่ในตารางตัวอักษร เจอแล้วลากนิ้วผ่านคำนั้น เลือกได้ทั้งคำไทยและคำอังกฤษ เล่นคนเดียวหรือผลัดกันแข่ง',
    en: 'Find the words hidden in the letter grid and drag across them. Thai or English words. Solo or take turns.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'words',
      label: { th: 'ภาษาของคำ', en: 'Word language' },
      options: [
        opt('auto', 'ตามภาษาแอป', 'Same as the app'),
        opt('th', 'คำไทย', 'Thai words'),
        opt('en', 'คำอังกฤษ', 'English words'),
      ],
      default: 'auto',
    },
    {
      id: 'size',
      label: { th: 'ขนาดตาราง', en: 'Grid' },
      options: [opt('8', '8×8 (6 คำ)', '8×8 (6 words)'), opt('10', '10×10 (8 คำ)', '10×10 (8 words)')],
      default: '8',
    },
    {
      id: 'time',
      label: { th: 'เวลา', en: 'Time' },
      options: [opt('90', '90 วินาที', '90 s'), opt('120', '2 นาที', '2 min'), opt('180', '3 นาที', '3 min')],
      default: '120',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'hard',
      name: { th: 'คำกลับหัว', en: 'Backwards words' },
      description: {
        th: 'คำซ่อนได้ทุกทิศ รวมถึงอ่านจากขวาไปซ้ายและล่างขึ้นบน',
        en: 'Words hide in all 8 directions, including backwards and upwards.',
      },
    },
    {
      id: 'noHints',
      name: { th: 'ห้ามใบ้', en: 'No hints' },
      description: { th: 'ปิดปุ่มคำใบ้', en: 'The hint button is gone.' },
    },
  ],
  sessionLengthSec: [90, 900],
  load: () => import('./index'),
};
