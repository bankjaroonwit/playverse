import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const miniGolf: GameManifest = {
  id: 'mini-golf',
  emoji: '⛳',
  name: { th: 'มินิกอล์ฟนิ้ว', en: 'Finger Mini Golf' },
  description: {
    th: 'ลากนิ้วถอยหลังแล้วปล่อยตีลูกให้ลงหลุม หลบน้ำ ทราย กังหัน เลือกตัวป่วนมากวนได้ เล่นคนเดียวหรือผลัดกันตีบนสนามเดียวกัน ลูกชนกันได้ ตีน้อยไม้สุดชนะ',
    en: 'Pull back and let go to putt. Dodge water, sand and windmills while troublemakers pop up. Play alone or take turns on one course where balls knock each other. Fewest strokes wins.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 6 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  settings: [
    {
      id: 'holes',
      label: { th: 'จำนวนหลุม', en: 'Holes' },
      options: [
        opt('6', '6 หลุม', '6 holes'),
        opt('9', '9 หลุม', '9 holes'),
        opt('18', '18 หลุม (ครบทุกหลุม)', '18 holes (all)'),
        opt('3', '3 หลุม', '3 holes'),
      ],
      default: '6',
    },
  ],
  modifiers: [
    {
      id: 'spinner',
      name: { th: 'กังหันโผล่', en: 'Spinner' },
      description: { th: 'กังหันหมุนโผล่กลางสนาม ปัดลูกกระเด็น', en: 'A spinning bar pops up and swats the ball.' },
    },
    {
      id: 'wind',
      name: { th: 'ลมพัด', en: 'Wind' },
      description: { th: 'ลมพัดลูกเบนออกจากทางที่เล็ง', en: 'A gust bends the ball off its line.' },
    },
    {
      id: 'ice',
      name: { th: 'พื้นน้ำแข็ง', en: 'Ice' },
      description: { th: 'สนามลื่นปรื๊ด ลูกไหลไม่ยอมหยุด', en: 'Slippery turf: the ball barely slows down.' },
    },
    {
      id: 'bigCup',
      name: { th: 'หลุมยักษ์', en: 'Giant cup' },
      description: { th: 'หลุมขยายใหญ่ ลงง่ายขึ้นมาก', en: 'The cup grows: much easier to sink.' },
    },
    {
      id: 'tinyCup',
      name: { th: 'หลุมจิ๋ว', en: 'Tiny cup' },
      description: { th: 'หลุมหดเล็ก ต้องตีเบาและแม่น', en: 'The cup shrinks: putt soft and true.' },
    },
    {
      id: 'portals',
      name: { th: 'ประตูวาร์ป', en: 'Portals' },
      description: { th: 'ประตูวาร์ปสองบาน ลูกเข้าบานหนึ่งออกอีกบาน', en: 'Two portals: in one, out the other.' },
    },
  ],
  sessionLengthSec: [90, 1500],
  load: () => import('./index'),
};
