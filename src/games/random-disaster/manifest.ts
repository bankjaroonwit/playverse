import type { GameManifest } from '@/core/game/contract';

export const randomDisaster: GameManifest = {
  id: 'random-disaster',
  emoji: '🌋',
  name: { th: 'หนีภัยพิบัติ', en: 'Escape the Disasters' },
  description: {
    th: 'ตัวจิ๋วเดินไปมาบนเกาะ แตะเพื่อกระโดดหลบภัยพิบัติที่สุ่มมาเรื่อย ๆ ฝนอุกกาบาต พื้นลาวา พายุ แผ่นดินไหว! คนสุดท้ายที่รอดชนะ เล่นพร้อมกันได้ถึง 4 คน',
    en: 'Little runners on an island — tap to jump through random disasters: meteors, lava, hurricanes, quakes! Last survivor wins. Up to 4 at once.',
  },
  category: 'weird',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
  },
  orientations: ['landscape'],
  input: { minTouchPoints: 2 },
  engine: 'physics',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'wins',
      label: { th: 'ชนะกี่รอบถึงชนะเกม', en: 'Round wins needed' },
      options: ['1', '2', '3'].map((v) => ({ value: v, label: { th: `${v} รอบ`, en: v } })),
      default: '2',
    },
  ],
  modifiers: [
    {
      id: 'chaos',
      name: { th: 'โลกาวินาศ', en: 'Apocalypse' },
      description: { th: 'ภัยพิบัติมาถี่ขึ้นเท่าตัว', en: 'Disasters come twice as often.' },
    },
    {
      id: 'giant',
      name: { th: 'ตัวโต', en: 'Big runners' },
      description: { th: 'ตัวใหญ่ขึ้น ชนกันบ่อย', en: 'Bigger runners bump into each other more.' },
    },
    {
      id: 'lowgrav',
      name: { th: 'ดวงจันทร์', en: 'Moon' },
      description: { th: 'แรงโน้มถ่วงต่ำตลอดเกม', en: 'Low gravity all game.' },
    },
  ],
  sessionLengthSec: [30, 300],
  load: () => import('./index'),
};
