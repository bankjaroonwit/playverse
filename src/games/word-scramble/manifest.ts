import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const wordScramble: GameManifest = {
  id: 'word-scramble',
  emoji: '🔤',
  name: { th: 'เรียงอักษรเป็นคำ', en: 'Unscramble' },
  description: {
    th: 'ตัวอักษรสลับมั่ว! เรียงให้เป็นคำตามหมวดก่อนหมดเวลา คำภาษาไทยหรืออังกฤษตามภาษาที่เลือก เล่นคนเดียวหรือผลัดกันแข่ง',
    en: 'The letters are jumbled! Rebuild the word for the category before time runs out. Thai or English words follow your language. Solo or take turns.',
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
      id: 'time',
      label: { th: 'เวลาเริ่มต้น', en: 'Starting time' },
      options: ['45', '60', '90'].map((v) => ({ value: v, label: { th: `${v} วินาที`, en: `${v} s` } })),
      default: '60',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'hard',
      name: { th: 'คำยาว', en: 'Long words' },
      description: { th: 'มีแต่คำยาว 6 ตัวขึ้นไป', en: 'Only words of 6+ letters.' },
    },
    {
      id: 'decoys',
      name: { th: 'ตัวหลอก', en: 'Decoy letters' },
      description: { th: 'มีตัวอักษรเกินมา 2 ตัวที่ไม่ได้ใช้', en: 'Two extra letters that do not belong.' },
    },
    {
      id: 'noHints',
      name: { th: 'ห้ามใบ้', en: 'No hints' },
      description: { th: 'ปิดปุ่มคำใบ้', en: 'The hint button is gone.' },
    },
  ],
  sessionLengthSec: [45, 360],
  load: () => import('./index'),
};
