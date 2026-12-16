import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const onTheDot: GameManifest = {
  id: 'on-the-dot',
  emoji: '⏱️',
  name: { th: 'หยุดให้เป๊ะ', en: 'On the Dot' },
  description: {
    th: 'ดูเวลาเป้าหมาย แล้วกดหยุดนาฬิกาให้ตรงที่สุด แต่นาฬิกาจะหายไปกลางทาง ต้องนับในใจ ยิ่งใกล้ยิ่งได้แต้ม เป๊ะติดกันมีคอมโบ เล่นคนเดียว ผลัดกัน หรือแข่งพร้อมกันบนจอเดียว',
    en: 'Read the target, then stop the clock right on it. The clock vanishes partway, so count in your head. Closer means more points, and dead-on streaks build combos. Solo, pass & play or head to head on one screen.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
    passAndPlay: { minPlayers: 2, maxPlayers: 6 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [60, 240],
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: [
        opt('5', '5 รอบ', '5 rounds'),
        opt('10', '10 รอบ', '10 rounds'),
        opt('15', '15 รอบ', '15 rounds'),
      ],
      default: '10',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('ramp', 'ไต่ระดับ', 'Ramp up'),
        opt('easy', 'ง่าย (เห็นนาฬิกาตลอด)', 'Easy (clock stays)'),
        opt('normal', 'กลาง (หายหลัง 1.5 วิ)', 'Normal (gone after 1.5 s)'),
        opt('hard', 'ยาก (มองไม่เห็นเลย)', 'Hard (never shown)'),
      ],
      default: 'ramp',
    },
  ],
  modifiers: [
    {
      id: 'stretch',
      name: { th: 'นาฬิกายืด', en: 'Stretchy clock' },
      description: {
        th: 'บางรอบนาฬิกาเดินเร็วหรือช้ากว่าจริงตอนที่ยังมองเห็น หลอกจังหวะ',
        en: 'Some rounds the visible clock runs fast or slow to throw your rhythm.',
      },
    },
    {
      id: 'ghost',
      name: { th: 'เลขหลอน', en: 'Ghost digits' },
      description: {
        th: 'หลังนาฬิกาหาย จะมีเลขผิดโผล่มาแวบ ๆ ให้เขว',
        en: 'Once the clock vanishes, wrong numbers flash up to throw you off.',
      },
    },
    {
      id: 'shift',
      name: { th: 'เปลี่ยนเป้า', en: 'Moving target' },
      description: {
        th: 'กลางรอบเป้าหมายเปลี่ยนกะทันหัน ต้องปรับการนับให้ทัน',
        en: 'The target changes partway through: adjust your count.',
      },
    },
    {
      id: 'runaway',
      name: { th: 'ปุ่มหนี', en: 'Runaway button' },
      description: {
        th: 'ปุ่มหยุดเล็กลงและกระโดดไปมา ต้องกดให้โดนปุ่มเท่านั้น',
        en: 'The stop button shrinks and hops around: only a hit on it counts.',
      },
    },
  ],
  load: () => import('./index'),
};
