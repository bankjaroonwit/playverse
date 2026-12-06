import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const xO: GameManifest = {
  id: 'x-o',
  emoji: '⭕',
  name: { th: 'X O', en: 'X O' },
  description: {
    th: 'ผลัดกันลง X กับ O ใครเรียงครบแถวก่อนชนะ! กระดาน 3×3 คลาสสิก หรือกระดานใหญ่เรียง 4 เรียง 5 พร้อมตัวป่วนตัวหาย ตัวตก และจับเวลา เล่นกับเพื่อนหรือบอทก็ได้',
    en: 'Take turns placing X and O; first to make a line wins! Classic 3×3 or big boards needing 4 or 5 in a row, with vanishing marks, gravity and a move timer. Play a friend or a bot.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 2 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'board',
      label: { th: 'กระดาน', en: 'Board' },
      options: [
        opt('3', '3×3 (เรียง 3)', '3×3 (3 in a row)'),
        opt('6', '6×6 (เรียง 4)', '6×6 (4 in a row)'),
        opt('9', '9×9 (เรียง 5)', '9×9 (5 in a row)'),
      ],
      default: '3',
    },
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ (สลับกันเริ่ม)', en: 'Rounds (take turns to start)' },
      options: [opt('1', '1 รอบ', '1'), opt('3', '3 รอบ', '3'), opt('5', '5 รอบ', '5')],
      default: '3',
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
      id: 'vanish',
      name: { th: 'ตัวหาย', en: 'Vanishing' },
      description: {
        th: 'แต่ละคนมีตัวบนกระดานได้จำกัด (3×3 ได้ 3 ตัว) ลงตัวใหม่ ตัวเก่าสุดหายไป ไม่มีเสมอ!',
        en: 'Each player keeps only a few marks (3 on 3×3); placing a new one removes your oldest. No more draws!',
      },
    },
    {
      id: 'gravity',
      name: { th: 'ตัวตก', en: 'Gravity' },
      description: {
        th: 'ตัวตกลงไปล่างสุดของคอลัมน์ ต้องวางแผนเป็นชั้น ๆ',
        en: 'Marks drop to the bottom of their column, so you build up in layers.',
      },
    },
    {
      id: 'timer',
      name: { th: 'จับเวลา 6 วิ', en: '6-second moves' },
      description: {
        th: 'ตาละ 6 วินาที คิดไม่ทันสุ่มลงให้',
        en: 'Six seconds a move, or a random cell is picked for you.',
      },
    },
  ],
  sessionLengthSec: [30, 600],
  load: () => import('./index'),
};
