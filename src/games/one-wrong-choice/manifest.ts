import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const oneWrongChoice: GameManifest = {
  id: 'one-wrong-choice',
  emoji: '🚪',
  name: { th: 'เลือกประตูให้รอด', en: 'Pick the Safe Door' },
  description: {
    th: 'เลือกประตูทีละขั้น มีกับดักซ่อนอยู่! ยิ่งไปลึกแต้มยิ่งเยอะ จะเก็บแต้มหรือเสี่ยงต่อ เลือกผิดครั้งเดียวหายหมด',
    en: 'Pick a door at every step — one hides a trap! The deeper you go the bigger the pot. Bank it or push on: one wrong choice loses it all.',
  },
  category: 'weird',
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
      id: 'runs',
      label: { th: 'เล่นคนละกี่ตา', en: 'Runs each' },
      options: [opt('2', '2 ตา', '2'), opt('3', '3 ตา', '3'), opt('5', '5 ตา', '5')],
      default: '3',
    },
  ],
  modifiers: [
    {
      id: 'cursed',
      name: { th: 'คำสาป', en: 'Cursed' },
      description: { th: 'ตั้งแต่ขั้น 4 มี 4 ประตู กับดัก 2 บาน', en: 'From step 4: four doors, two traps.' },
    },
    {
      id: 'greedy',
      name: { th: 'โลภ', en: 'Greedy' },
      description: {
        th: 'แต้มขั้นละ ×1.5 แต่เก็บแต้มได้ทุก 3 ขั้นเท่านั้น',
        en: '×1.5 points, but you can only bank every 3 steps.',
      },
    },
    {
      id: 'noItems',
      name: { th: 'มือเปล่า', en: 'No items' },
      description: { th: 'ไม่มีไฟฉาย โล่ หรือเหรียญ', en: 'No torches, shields or coins.' },
    },
  ],
  sessionLengthSec: [60, 480],
  load: () => import('./index'),
};
