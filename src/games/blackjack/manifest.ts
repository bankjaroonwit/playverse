import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const blackjack: GameManifest = {
  id: 'blackjack',
  emoji: '♠️',
  name: { th: 'แบล็คแจ็ค', en: 'Blackjack' },
  description: {
    th: 'จั่วไพ่ให้ใกล้ 21 กว่าเจ้ามือ แต่อย่าให้แตก! จั่ว หยุด ดับเบิล แยกไพ่ได้ครบ บอทเป็นเจ้ามือ นับแต้ม ไม่ใช้เงิน',
    en: 'Get closer to 21 than the dealer without going bust. Hit, stand, double and split against a bot dealer. Points only, no money.',
  },
  category: 'cards',
  modes: { solo: { minPlayers: 1, maxPlayers: 1 }, passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนตา', en: 'Rounds' },
      options: [opt('5', '5 ตา', '5'), opt('10', '10 ตา', '10'), opt('15', '15 ตา', '15')],
      default: '10',
    },
  ],
  sessionLengthSec: [120, 1200],
  modifiers: [
    {
      id: 'joker',
      name: { th: 'โจ๊กเกอร์', en: 'Jokers' },
      description: {
        th: 'มีโจ๊กเกอร์ปนในกอง เป็นแต้มอะไรก็ได้ 1–11 เจ้ามือก็จั่วได้นะ',
        en: 'Jokers in the shoe count as whatever suits you, 1 to 11. The dealer can draw them too.',
      },
    },
    {
      id: 'rush',
      name: { th: 'รีบตัดสินใจ', en: 'Quick call' },
      description: {
        th: 'มีเวลาคิดแค่ 6 วินาที หมดเวลาถือว่าหยุด',
        en: 'Six seconds to decide, or you stand.',
      },
    },
    {
      id: 'hidden',
      name: { th: 'เจ้ามือปิดไพ่', en: 'Dealer in the dark' },
      description: {
        th: 'เจ้ามือคว่ำไพ่ทั้งสองใบ ต้องเดาเอาเอง',
        en: 'Both of the dealer’s cards stay face down.',
      },
    },
    {
      id: 'limit',
      name: { th: 'เพดานเปลี่ยน', en: 'Moving limit' },
      description: {
        th: 'แต่ละตาสุ่มเพดานใหม่ 21–27 เจ้ามือหยุดเมื่อห่างเพดานไม่เกิน 4',
        en: 'Each round has a new limit from 21 to 27. The dealer stands within 4 of it.',
      },
    },
  ],
  load: () => import('./index'),
};
