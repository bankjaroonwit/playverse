import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const weighIt: GameManifest = {
  id: 'weigh-it',
  emoji: '⚖️',
  name: { th: 'ชั่งให้เป๊ะ', en: 'Weigh It Right' },
  description: {
    th: 'มีน้ำหนักเป้าหมายมาให้ ต้องชั่งให้ได้เป๊ะ! กดค้างเทข้าวสารให้พอดี (ของที่ลอยอยู่ยังตกลงมาอีก) วางผลไม้ที่ไม่บอกน้ำหนัก หรือใส่ลูกตุ้มบนตาชั่งสองแขนให้เท่ากล่องปริศนา ใครใกล้สุดชนะ',
    en: 'Hit a target weight exactly! Hold to pour rice (grains in the air still land), pile on fruit with hidden weights, or load a balance to match a mystery box. Closest wins.',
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
      options: [opt('3', '3 รอบ', '3'), opt('5', '5 รอบ', '5'), opt('8', '8 รอบ', '8')],
      default: '3',
    },
    {
      id: 'mode',
      label: { th: 'แบบการชั่ง', en: 'Challenge' },
      options: [
        opt('mix', 'สลับทุกแบบ', 'Mix them all'),
        opt('pour', 'เทให้พอดี', 'Pour it right'),
        opt('items', 'วางของ', 'Pile it on'),
        opt('balance', 'ตาชั่งสองแขน', 'Balance it'),
      ],
      default: 'mix',
    },
    {
      id: 'level',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('normal', 'ปกติ (ไม่มีตัวเลข จำกัดครั้ง)', 'Normal (no numbers, limited moves)'),
        opt('hard', 'ยาก (ไม่มีขีดเป้า คานฝืดมาก)', 'Hard (no target mark, very sticky beam)'),
        opt('easy', 'ง่าย (มีตัวเลขให้ดู)', 'Easy (live numbers)'),
      ],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'blind',
      name: { th: 'จอดับ', en: 'Scale goes dark' },
      description: {
        th: 'ตาชั่งดับหลังเริ่ม 1 วินาที ต้องกะด้วยตาตัวเอง',
        en: 'The scale switches off a second after you start, so judge it by eye.',
      },
    },
    {
      id: 'wind',
      name: { th: 'ลมพัด', en: 'Gusty' },
      description: {
        th: 'ลมกระโชกเป็นพัก ๆ ของที่เทบางส่วนปลิวออกนอกชาม',
        en: 'Gusts blow some of the pour past the bowl.',
      },
    },
    {
      id: 'cat',
      name: { th: 'แมวกวน', en: 'Cat on the scale' },
      description: {
        th: 'แมวกระโดดขึ้นตาชั่งแป๊บหนึ่ง เข็มเพี้ยนไปหมด',
        en: 'A cat hops on the scale for a moment and throws the reading.',
      },
    },
    {
      id: 'timer',
      name: { th: 'เวลาครึ่งเดียว', en: 'Half time' },
      description: {
        th: 'เวลาแต่ละตาเหลือครึ่งเดียว',
        en: 'Every turn gets half the time.',
      },
    },
  ],
  sessionLengthSec: [60, 600],
  load: () => import('./index'),
};
