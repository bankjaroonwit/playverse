import type { GameManifest } from '@/core/game/contract';

export const fallingFloor: GameManifest = {
  id: 'falling-floor',
  emoji: '🕳️',
  name: { th: 'พื้นแตกห้ามตก', en: "Don't Fall" },
  description: {
    th: 'ยืนบนพื้นกระเบื้องลอยฟ้าที่แตกเรื่อย ๆ ยืนนานไปก็แตก! กดค้างเดิน ชนเพื่อนให้ตก คนสุดท้ายที่รอดชนะ เล่นพร้อมกันได้ถึง 4 คน',
    en: 'A floating tile floor that keeps cracking — stand still too long and it breaks! Hold to walk, shove friends off, last one standing wins. Up to 4 at once.',
  },
  category: 'chaos',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
  },
  orientations: ['landscape'],
  input: { minTouchPoints: 2 },
  engine: 'canvas2d',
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
      id: 'fast',
      name: { th: 'พื้นเปราะ', en: 'Brittle' },
      description: { th: 'พื้นแตกเร็วขึ้นมาก', en: 'Tiles crack much faster.' },
    },
    {
      id: 'ice',
      name: { th: 'พื้นน้ำแข็ง', en: 'Ice' },
      description: { th: 'ลื่น หยุดยาก', en: 'Slippery — hard to stop.' },
    },
    {
      id: 'tiny',
      name: { th: 'เวทีจิ๋ว', en: 'Tiny floor' },
      description: { th: 'พื้นเล็กลงเหลือ 7×4', en: 'A smaller 7×4 floor.' },
    },
  ],
  sessionLengthSec: [30, 240],
  load: () => import('./index'),
};
