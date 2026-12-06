import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const fourColors: GameManifest = {
  id: 'four-colors',
  emoji: '🎴',
  name: { th: 'ไพ่สี่สี', en: 'Four Colors' },
  description: {
    th: 'ลงไพ่ให้ตรงสี ตรงเลข หรือตรงสัญลักษณ์ ใช้ไพ่ข้าม กลับทิศ +2 +4 แกล้งเพื่อน อย่าลืมกด "เหลือใบเดียว!" ใครไพ่หมดมือก่อนชนะ เล่นกับเพื่อนหรือกับบอทก็ได้',
    en: 'Match the colour, number or symbol. Skip, reverse, +2 and +4 your friends, and don’t forget to call "Last card!". First to empty their hand wins. Play with friends or bots.',
  },
  category: 'cards',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'bots',
      label: { th: 'บอทร่วมโต๊ะ (เล่นคนเดียวมีอย่างน้อย 1)', en: 'Bots at the table (solo: at least 1)' },
      options: [opt('0', 'ไม่มี', 'None'), opt('1', '1 ตัว', '1'), opt('2', '2 ตัว', '2'), opt('3', '3 ตัว', '3')],
      default: '2',
    },
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: [opt('1', '1 รอบ', '1'), opt('3', '3 รอบ', '3'), opt('5', '5 รอบ', '5')],
      default: '1',
    },
  ],
  modifiers: [
    {
      id: 'stack',
      name: { th: 'ซ้อน +2/+4', en: 'Stacking' },
      description: {
        th: 'โดน +2 หรือ +4 แล้วลง +2/+4 ซ้อนส่งต่อได้ คนที่ซ้อนไม่ได้รับทั้งหมด',
        en: 'Answer a +2 or +4 with another to pass it on; whoever can’t stack draws the lot.',
      },
    },
    {
      id: 'sevenZero',
      name: { th: '7 สลับ 0 ส่งต่อ', en: 'Seven-zero' },
      description: {
        th: 'ลง 7 สลับไพ่ทั้งมือกับคนที่เลือก ลง 0 ทุกคนส่งไพ่ทั้งมือต่อไปตามทิศ',
        en: 'A 7 swaps hands with a player you pick; a 0 passes every hand along.',
      },
    },
    {
      id: 'drawUntil',
      name: { th: 'จั่วจนกว่าจะลงได้', en: 'Draw till you can' },
      description: {
        th: 'ไม่มีไพ่ลง ต้องจั่วไปเรื่อย ๆ จนได้ใบที่ลงได้',
        en: 'No card to play? Keep drawing until you get one.',
      },
    },
  ],
  sessionLengthSec: [180, 1500],
  load: () => import('./index'),
};
