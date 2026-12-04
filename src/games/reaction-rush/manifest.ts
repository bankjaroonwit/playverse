import type { GameManifest } from '@/core/game/contract';

export const reactionRush: GameManifest = {
  id: 'reaction-rush',
  emoji: '⚡',
  name: { th: 'แตะให้ไวที่สุด', en: 'Fastest Tap' },
  description: {
    th: 'รอจนจอเป็นสีเขียวแล้วแตะให้ไวที่สุด แตะก่อนโดนปรับ ใครเฉลี่ยเร็วสุดชนะ เล่นพร้อมกันบนจอเดียวได้ถึง 4 คน',
    en: 'Wait for green, then tap as fast as you can. Jump the gun and you pay for it. Lowest average wins — up to 4 players at once.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: ['3', '5', '7'].map((v) => ({ value: v, label: { th: `${v} รอบ`, en: `${v} rounds` } })),
      default: '5',
    },
  ],
  modifiers: [
    {
      id: 'decoy',
      name: { th: 'ตัวหลอก', en: 'Decoys' },
      description: {
        th: 'บางรอบจอจะแวบเป็นสีส้มหลอก แตะตอนนั้นถือว่าออกตัวก่อน',
        en: 'Fake orange flashes — tapping one is a false start.',
      },
    },
    {
      id: 'flash',
      name: { th: 'แวบเดียว', en: 'Flash' },
      description: { th: 'สีเขียวอยู่แค่ 0.7 วินาที', en: 'Green only lasts 0.7 seconds.' },
    },
  ],
  hudScores: false,
  sessionLengthSec: [30, 120],
  load: () => import('./index'),
};
