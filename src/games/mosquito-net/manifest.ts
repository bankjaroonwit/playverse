import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const mosquitoNet: GameManifest = {
  id: 'mosquito-net',
  emoji: '🦟',
  name: { th: 'วาดมุ้งกันยุง', en: 'Draw the Net' },
  description: {
    th: 'ลูกแมวกำลังหลับ ยุงกำลังมา! ลากนิ้ววาดมุ้งเส้นเดียวจบ พอปล่อยนิ้วเส้นจะกลายเป็นของจริงมีน้ำหนัก กันยุงให้ได้ 8 วินาที ใช้เชือกน้อยยิ่งได้ดาวเยอะ ระวังน้ำ หนาม และทุเรียนกลิ้ง เล่นคนเดียว ผลัดกัน หรือแข่ง 2 คน',
    en: 'The kitten is asleep and mosquitoes are coming! Draw a net in one stroke; lift your finger and it turns solid and heavy. Keep them out for 8 seconds. Less rope, more stars. Mind the water, spikes and rolling durians. Solo, pass & play or a 2-player race.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 2 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1, drawing: true },
  engine: 'physics',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [60, 1500],
  settings: [
    {
      id: 'levels',
      label: { th: 'จำนวนด่าน', en: 'Levels' },
      options: [opt('3', '3 ด่าน', '3'), opt('5', '5 ด่าน', '5'), opt('8', '8 ด่าน', '8')],
      default: '5',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('easy', 'ง่าย', 'Easy'),
        opt('normal', 'กลาง (น้ำ หนาม ทุเรียน)', 'Normal (water, spikes, durians)'),
        opt('hard', 'ยาก', 'Hard'),
      ],
      default: 'easy',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อด่าน', en: 'Time per level' },
      options: [opt('60', '1 นาที', '1 min'), opt('120', '2 นาที', '2 min'), opt('180', '3 นาที', '3 min')],
      default: '120',
    },
  ],
  modifiers: [
    {
      id: 'swarm',
      name: { th: 'ยุงยกฝูง', en: 'Full swarm' },
      description: { th: 'ยุงมาเยอะกว่าเดิมเกือบเท่าตัว', en: 'Nearly twice as many mosquitoes.' },
    },
    {
      id: 'giant',
      name: { th: 'ยุงยักษ์', en: 'Giant mosquito' },
      description: {
        th: 'มียุงตัวยักษ์มาด้วย 1 ตัว ชนทีมุ้งสะเทือน',
        en: 'One huge mosquito joins in and rams the net.',
      },
    },
    {
      id: 'wind',
      name: { th: 'ลมแรง', en: 'Strong wind' },
      description: { th: 'ลมพัดมุ้งไปมาซ้ายขวาเป็นระยะ', en: 'Gusts push the net left and right.' },
    },
    {
      id: 'lessInk',
      name: { th: 'เชือกใกล้หมด', en: 'Short rope' },
      description: {
        th: 'เชือกมีนิดเดียว ต้องวาดให้ประหยัดที่สุด',
        en: 'There is barely enough rope: waste none of it.',
      },
    },
  ],
  load: () => import('./index'),
};
