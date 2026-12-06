import type { GameManifest } from '@/core/game/contract';

export const ohanaCards: GameManifest = {
  id: 'ohana-cards',
  emoji: '🌺',
  name: { th: 'ไพ่ Ohana', en: 'Ohana Cards' },
  description: {
    th: 'วางมือถือกลางวง ผลัดกันจั่วไพ่ A ถึง K แต่ละใบมีบทลงโทษ ไพ่ 9 สุ่มมินิเกม ห้ามชี้นิ้ว! จบสำรับใครโดนน้อยสุดชนะ',
    en: 'Phone in the middle of the circle — draw A to K, every card has a forfeit, 9 starts a mini-game. No pointing! Fewest hits wins.',
  },
  category: 'cards',
  modes: { passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'deck',
      label: { th: 'จำนวนไพ่', en: 'Deck' },
      options: [
        { value: '26', label: { th: 'ครึ่งสำรับ (26 ใบ)', en: 'Half deck (26)' } },
        { value: '52', label: { th: 'เต็มสำรับ (52 ใบ)', en: 'Full deck (52)' } },
      ],
      default: '52',
    },
  ],
  modifiers: [
    {
      id: 'fast',
      name: { th: 'มินิเกมโหด', en: 'Hard mini-games' },
      description: {
        th: 'มินิเกมไพ่ 9 เร็วขึ้น: สีหลอกตาให้เวลาน้อยลง ตบเร็วปิดเร็วขึ้น',
        en: 'Card-9 mini-games are faster: less time in Colour trap, Slap! closes sooner.',
      },
    },
  ],
  sessionLengthSec: [300, 1800],
  load: () => import('./index'),
};
