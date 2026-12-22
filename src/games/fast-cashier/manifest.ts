import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const fastCashier: GameManifest = {
  id: 'fast-cashier',
  emoji: '🏪',
  name: { th: 'แคชเชียร์มือไว', en: 'Fast Cashier' },
  description: {
    th: 'ลูกค้าต่อคิวยาว! ดูราคากับเงินที่จ่ายมา แล้วหยิบแบงก์และเหรียญทอนให้พอดีก่อนลูกค้าหมดความอดทน ยิ่งไวยิ่งได้แต้ม ทอนถูกติดกันมีคอมโบ เล่นคนเดียว ผลัดกัน หรือแข่ง 2 คนคนละฝั่งจอ',
    en: 'The queue is long! Check the price and what was paid, then hand back the exact change before patience runs out. Faster pays more and streaks build combos. Solo, pass & play or 2 players head to head.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 2 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [60, 480],
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาเข้ากะ', en: 'Shift length' },
      options: [opt('60', '60 วินาที', '60 s'), opt('90', '90 วินาที', '90 s'), opt('120', '120 วินาที', '120 s')],
      default: '90',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('easy', 'ง่าย (ลูกค้าใจเย็น)', 'Easy (patient customers)'),
        opt('normal', 'กลาง', 'Normal'),
        opt('hard', 'ยาก (ไม่บอกยอดในถาด)', 'Hard (no tray total)'),
      ],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'empty',
      name: { th: 'เงินทอนหมด', en: 'Out of change' },
      description: {
        th: 'แบงก์หรือเหรียญบางชนิดหมดลิ้นชัก ต้องหาทางทอนแบบอื่น',
        en: 'Some notes or coins run out: find another way to make the change.',
      },
    },
    {
      id: 'extra',
      name: { th: 'เอาเพิ่มอีกชิ้น', en: 'One more thing' },
      description: {
        th: 'ลูกค้าบางคนหยิบของเพิ่มกลางคัน ราคาเปลี่ยนทันที',
        en: 'Some customers add an item halfway, and the price jumps.',
      },
    },
    {
      id: 'fake',
      name: { th: 'แบงก์ปลอม', en: 'Fake notes' },
      description: {
        th: 'แบงก์จริงต้องมีรูปช้าง คำว่า "บาท" และสีถูก เจอของปลอมให้กดปุ่มแบงก์ปลอม ถ้าเผลอรับเสีย 100 แต้ม',
        en: 'A real note has an elephant, the word "BAHT" and the right colour. Spot a fake and press the button; taking one costs 100.',
      },
    },
    {
      id: 'cat',
      name: { th: 'แมวขึ้นเคาน์เตอร์', en: 'Counter cat' },
      description: {
        th: 'แมวเดินมาบังลิ้นชักและปัดเงินตกจากถาด แตะตัวแมวเพื่อไล่',
        en: 'A cat blocks the drawer and swipes money off the tray. Tap it to shoo it away.',
      },
    },
  ],
  load: () => import('./index'),
};
