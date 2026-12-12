import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const mixRight: GameManifest = {
  id: 'mix-right',
  emoji: '🎨',
  name: { th: 'ผสมสีให้เป๊ะ', en: 'Mix It Right' },
  description: {
    th: 'เทแม่สีลงถังให้ได้สีตามโจทย์ แต่ผสมได้ครั้งเดียว! ต้องกะสัดส่วนเอาเอง ยิ่งเหมือนยิ่งได้คะแนน เล่นคนเดียวหรือผลัดกันแข่งสีชุดเดียวกัน',
    en: 'Pour primary paints into the bucket to match the target colour, but you only get to mix once! Judge the ratios by eye. Solo or take turns on the same colours.',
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
  settings: [
    {
      id: 'colors',
      label: { th: 'จำนวนสี', en: 'Colours' },
      options: [opt('3', '3 สี', '3'), opt('5', '5 สี', '5'), opt('8', '8 สี', '8')],
      default: '3',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อสี', en: 'Time per colour' },
      options: [opt('0', 'ไม่จับเวลา', 'No limit'), opt('30', '30 วินาที', '30 s'), opt('15', '15 วินาที', '15 s')],
      default: '0',
    },
  ],
  modifiers: [
    {
      id: 'shaky',
      name: { th: 'มือสั่น', en: 'Shaky hands' },
      description: {
        th: 'ทุกครั้งที่เท สีจะไหลออกมามากหรือน้อยกว่าปกติแบบสุ่ม',
        en: 'Every pour comes out a random amount more or less than usual.',
      },
    },
    {
      id: 'shuffle',
      name: { th: 'สลับขวด', en: 'Shuffled bottles' },
      description: {
        th: 'ขวดสีสลับตำแหน่งทุกสี ดูให้ดีก่อนกด',
        en: 'The bottles swap places for every colour — look before you pour.',
      },
    },
  ],
  sessionLengthSec: [45, 480],
  load: () => import('./index'),
};
