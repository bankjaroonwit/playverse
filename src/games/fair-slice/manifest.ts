import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const fairSlice: GameManifest = {
  id: 'fair-slice',
  emoji: '🔪',
  name: { th: 'แบ่งครึ่งให้เท่า', en: 'Fair Slice' },
  description: {
    th: 'ลากนิ้วตัดครั้งเดียวให้ได้ 2 ชิ้นเท่ากันเป๊ะ! ปลาทู ครัวซองต์ ไอศกรีม น่องไก่ รูปทรงบิดเบี้ยวไม่มีแกนสมมาตรให้โกง มีรอบแบ่ง 4 ชิ้นและพิซซ่าที่หน้าต้องเท่ากันด้วย',
    en: 'One swipe, two perfectly equal pieces! Mackerel, croissant, ice cream, drumstick: warped shapes with no easy line of symmetry. Plus four-way cuts and pizzas where the toppings must be fair too.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: [opt('4', '4 รอบ', '4'), opt('6', '6 รอบ', '6'), opt('8', '8 รอบ', '8')],
      default: '4',
    },
    {
      id: 'mode',
      label: { th: 'แบบการตัด', en: 'Cuts' },
      options: [
        opt('mix', 'สลับ (ครึ่ง · พิซซ่า · 4 ชิ้น)', 'Mix (halves · pizza · quarters)'),
        opt('half', 'แบ่งครึ่งอย่างเดียว', 'Halves only'),
      ],
      default: 'mix',
    },
  ],
  modifiers: [
    {
      id: 'spin',
      name: { th: 'ของหมุน', en: 'Spinning' },
      description: {
        th: 'ของบนเขียงหมุนอยู่ตลอด ต้องจับจังหวะตัด',
        en: 'The food keeps turning on the board, so time your cut.',
      },
    },
    {
      id: 'ghost',
      name: { th: 'ของหาย', en: 'Vanishing' },
      description: {
        th: 'ของโผล่ให้ดู 1.5 วินาทีแล้วหายไป ต้องตัดจากความจำ',
        en: 'The food shows for 1.5 seconds, then disappears: cut from memory.',
      },
    },
    {
      id: 'odd',
      name: { th: 'ไม่ใช่ครึ่ง', en: 'Odd split' },
      description: {
        th: 'บางรอบต้องแบ่ง 25/75, 30/70 หรือ 40/60 แทนครึ่ง',
        en: 'Some rounds ask for 25/75, 30/70 or 40/60 instead of halves.',
      },
    },
    {
      id: 'quick',
      name: { th: 'มีดไว', en: 'Quick knife' },
      description: { th: 'เวลาตัดเหลือไม่ถึงครึ่ง', en: 'Less than half the time to cut.' },
    },
  ],
  sessionLengthSec: [60, 480],
  load: () => import('./index'),
};
