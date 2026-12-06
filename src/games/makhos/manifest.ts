import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const makhos: GameManifest = {
  id: 'makhos',
  emoji: '⚪',
  name: { th: 'หมากฮอส', en: 'Thai Checkers' },
  description: {
    th: 'หมากฮอสแบบไทย ฝ่ายละ 8 ตัว เดินทแยง บังคับกิน เดินถึงแถวสุดท้ายได้ฮอสที่วิ่งได้ไกล กินหมดหรือเดินไม่ได้แพ้ เล่นกับเพื่อนหรือบอท 3 ระดับ',
    en: 'Thai-style checkers: eight pieces each, diagonal moves, captures are compulsory, and reaching the far row crowns a flying king. Play a friend or a bot at three levels.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 2 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนเกม (สลับกันเริ่ม)', en: 'Games (take turns to start)' },
      options: [opt('1', '1 เกม', '1'), opt('3', '3 เกม', '3')],
      default: '1',
    },
    {
      id: 'level',
      label: { th: 'ความเก่งของบอท (เล่นคนเดียว)', en: 'Bot skill (solo)' },
      options: [opt('easy', 'ง่าย', 'Easy'), opt('normal', 'ปานกลาง', 'Normal'), opt('hard', 'เก่ง', 'Hard')],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'backCapture',
      name: { th: 'เบี้ยกินถอยหลังได้', en: 'Men capture backwards' },
      description: {
        th: 'เบี้ยกินได้ทั้งข้างหน้าและข้างหลัง (เดินยังเดินหน้าอย่างเดียว)',
        en: 'Men may capture backwards too (they still only move forwards).',
      },
    },
    {
      id: 'noHints',
      name: { th: 'ไม่ช่วยชี้', en: 'No hints' },
      description: {
        th: 'ไม่เรืองตัวที่เดินได้ ต้องหาเองว่าตัวไหนต้องกิน',
        en: "Pieces that can move don't glow: spot the forced capture yourself.",
      },
    },
  ],
  sessionLengthSec: [180, 1200],
  load: () => import('./index'),
};
