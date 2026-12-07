import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const hideSeek: GameManifest = {
  id: 'hide-seek',
  emoji: '🦆',
  name: { th: 'ซ่อนแล้วหา', en: 'Hide and Seek' },
  description: {
    th: 'ผลัดกันซ่อนของในฉากตลาดนัดกลางคืนหรือห้องนอนรก ๆ ลากไปแอบหลังร้าน กล่อง หรือคนเดิน แล้วส่งมือถือให้เพื่อนหาให้เจอก่อนหมดเวลา ฉากสุ่มใหม่ทุกตา หาไวได้แต้ม ซ่อนเนียนก็ได้แต้ม!',
    en: 'Take turns hiding an item in a night market or a messy bedroom: tuck it behind stalls, boxes or passers-by, then pass the phone for a friend to find it before time runs out. A new scene every turn. Fast finders and sneaky hiders both score!',
  },
  category: 'party',
  modes: { passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ (ทุกคนได้ซ่อนรอบละครั้ง)', en: 'Rounds (everyone hides once a round)' },
      options: [opt('1', '1 รอบ', '1'), opt('2', '2 รอบ', '2'), opt('3', '3 รอบ', '3')],
      default: '1',
    },
    {
      id: 'time',
      label: { th: 'เวลาหา', en: 'Time to find' },
      options: [opt('30', '30 วินาที', '30 s'), opt('45', '45 วินาที', '45 s'), opt('20', '20 วินาที', '20 s')],
      default: '30',
    },
    {
      id: 'scene',
      label: { th: 'ฉาก', en: 'Scene' },
      options: [
        opt('mix', 'สลับกัน', 'Take turns'),
        opt('market', 'ตลาดนัดกลางคืน', 'Night market'),
        opt('room', 'ห้องนอนรก ๆ', 'Messy bedroom'),
      ],
      default: 'mix',
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
