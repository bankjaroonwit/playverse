import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const safeCracker: GameManifest = {
  id: 'safe-cracker',
  emoji: '🔐',
  name: { th: 'ถอดรหัสตู้เซฟ', en: 'Safe Cracker' },
  description: {
    th: 'เรียงอัญมณีให้ตรงกับรหัสลับของตู้เซฟ ทุกครั้งที่เดา เซฟจะบอกแค่ว่าถูกช่องกี่เม็ด ถูกเม็ดแต่ผิดช่องกี่เม็ด คิดให้ดีแล้วเปิดให้ได้ใน 10 ครั้ง ยิ่งเดาน้อยยิ่งได้แต้ม ผลัดกันเล่นได้ถึง 8 คน ทุกคนได้รหัสเดียวกัน',
    en: 'Line up the gems to match the safe’s secret code. Each guess only tells you how many are in place and how many are right but misplaced. Work it out in 10 guesses: fewer pays more. Up to 8 players, all on the same code.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [60, 1500],
  settings: [
    {
      id: 'safes',
      label: { th: 'จำนวนตู้เซฟ', en: 'Safes' },
      options: [opt('1', '1 ตู้', '1'), opt('3', '3 ตู้', '3'), opt('5', '5 ตู้', '5')],
      default: '3',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('easy', 'ง่าย (4 ช่อง ไม่ซ้ำ)', 'Easy (4 slots, no repeats)'),
        opt('normal', 'กลาง (4 ช่อง ซ้ำได้)', 'Normal (4 slots, repeats)'),
        opt('hard', 'ยาก (5 ช่อง 8 เม็ด)', 'Hard (5 slots, 8 gems)'),
      ],
      default: 'easy',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อตู้', en: 'Time per safe' },
      options: [opt('60', '1 นาที', '1 min'), opt('180', '3 นาที', '3 min'), opt('300', '5 นาที', '5 min')],
      default: '180',
    },
  ],
  modifiers: [
    {
      id: 'liar',
      name: { th: 'เซฟโกหก', en: 'Lying safe' },
      description: {
        th: 'คำใบ้ใน 5 ครั้งแรกจะผิดอยู่ 1 ครั้ง ต้องจับให้ได้ว่าอันไหน',
        en: 'One of the first 5 clues is false. Work out which.',
      },
    },
    {
      id: 'shift',
      name: { th: 'รหัสเลื่อน', en: 'Sliding code' },
      description: {
        th: 'หลังเดาครั้งที่ 4 รหัสทั้งแถวเลื่อนไปทางขวา 1 ช่อง',
        en: 'After guess 4 the whole code slides one slot to the right.',
      },
    },
    {
      id: 'fade',
      name: { th: 'หมึกจาง', en: 'Fading ink' },
      description: {
        th: 'เห็นแค่ 3 ครั้งล่าสุดที่เดา ที่เหลือต้องจำเอง',
        en: 'Only your last 3 guesses stay readable. Remember the rest.',
      },
    },
    {
      id: 'alarm',
      name: { th: 'สัญญาณกันขโมย', en: 'Burglar alarm' },
      description: {
        th: 'เดาแล้วไม่ถูกช่องเลยสักเม็ด ไซเรนดัง เวลาหาย 15 วินาที',
        en: 'A guess with no gem in place sets off the siren: 15 seconds lost.',
      },
    },
  ],
  load: () => import('./index'),
};
