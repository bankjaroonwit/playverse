import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const poker: GameManifest = {
  id: 'poker',
  emoji: '🃏',
  name: { th: 'โป๊กเกอร์', en: 'Poker' },
  description: {
    th: "Texas Hold'em ใช้ชิปสมมติ ไม่มีเงินจริง ไพ่ในมือ 2 ใบ + ไพ่กลาง 5 ใบ กดค้างเพื่อแอบดูไพ่ ส่งมือถือเฉพาะตาที่ต้องตัดสินใจ มีบอทมาเติมโต๊ะ แอปคิดกองกลาง กองย่อย และไพ่ใครใหญ่ให้เอง",
    en: "Texas Hold'em for play chips, no real money. Two cards in hand plus five shared: hold to peek, pass the phone only when it's your call, bots fill the table, and the app works out pots, side pots and the winning hand.",
  },
  category: 'cards',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 6 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'hands',
      label: { th: 'จำนวนตา', en: 'Hands' },
      options: [opt('8', '8 ตา', '8'), opt('15', '15 ตา', '15'), opt('30', '30 ตา', '30')],
      default: '15',
    },
    {
      id: 'bots',
      label: { th: 'บอทร่วมโต๊ะ', en: 'Bots at the table' },
      options: [
        opt('0', 'ไม่มี (คนเล่นอย่างเดียว)', 'None (humans only)'),
        opt('1', '1 ตัว', '1'),
        opt('3', '3 ตัว', '3'),
        opt('5', '5 ตัว', '5'),
      ],
      default: '3',
    },
    {
      id: 'chips',
      label: { th: 'ชิปเริ่มต้น', en: 'Starting chips' },
      options: [
        opt('1000', '1,000', '1,000'),
        opt('500', '500 (จบไว)', '500 (quick)'),
        opt('2000', '2,000', '2,000'),
      ],
      default: '1000',
    },
  ],
  modifiers: [
    {
      id: 'turbo',
      name: { th: 'บลายด์ขึ้นไว', en: 'Turbo blinds' },
      description: {
        th: 'บลายด์เพิ่มขึ้นทุก 3 ตา (ปกติทุก 6 ตา) เกมเดือดเร็ว',
        en: 'Blinds go up every 3 hands instead of 6.',
      },
    },
    {
      id: 'oneUp',
      name: { th: 'เปิดไพ่หนึ่งใบ', en: 'One card up' },
      description: {
        th: 'ไพ่ใบแรกของทุกคนหงายให้ทั้งโต๊ะเห็น',
        en: "Everyone's first card is face up for the whole table.",
      },
    },
  ],
  sessionLengthSec: [300, 2400],
  load: () => import('./index'),
};
