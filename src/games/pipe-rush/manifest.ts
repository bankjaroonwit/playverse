import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const pipeRush: GameManifest = {
  id: 'pipe-rush',
  emoji: '🚰',
  name: { th: 'ต่อท่อให้น้ำไหล', en: 'Pipe Rush' },
  description: {
    th: 'น้ำกำลังจะมา! แตะหมุนท่อให้ต่อจากก๊อกไปถึงอ่างก่อนน้ำรั่ว ท่อยิ่งยาวยิ่งได้แต้ม ถึงอ่างได้แต้ม 2 เท่า จะเอาชัวร์หรือจะอ้อมไปเก็บดาวก่อน เล่นคนเดียว ผลัดกัน หรือแข่ง 2 คนคนละฝั่งจอ',
    en: 'Water is coming! Tap pipes to turn them and link the tap to the tub before it leaks. Longer pipes score more and reaching the tub doubles it: play safe or detour for stars? Solo, pass & play or 2 players head to head.',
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
  sessionLengthSec: [90, 900],
  settings: [
    {
      id: 'stages',
      label: { th: 'จำนวนด่าน', en: 'Stages' },
      options: [opt('3', '3 ด่าน', '3'), opt('5', '5 ด่าน', '5'), opt('7', '7 ด่าน', '7')],
      default: '3',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('easy', 'ง่าย (น้ำไหลช้า)', 'Easy (slow water)'),
        opt('normal', 'กลาง', 'Normal'),
        opt('hard', 'ยาก (น้ำเร็ว ไม่บอกทาง)', 'Hard (fast, no route hint)'),
      ],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'rust',
      name: { th: 'ท่อสนิม', en: 'Rusty pipes' },
      description: {
        th: 'ท่อบางอันขึ้นสนิม หมุนไม่ได้ ต้องต่อให้เข้ากับมัน',
        en: 'Some pipes are rusted stuck: build around them.',
      },
    },
    {
      id: 'quake',
      name: { th: 'แผ่นดินไหว', en: 'Quake' },
      description: {
        th: 'พื้นสั่นเป็นระยะ ท่อที่ยังแห้งบางอันหมุนเอง ต้องรีบแก้',
        en: 'Tremors turn some dry pipes by themselves. Fix them fast!',
      },
    },
    {
      id: 'dark',
      name: { th: 'ไฟดับ', en: 'Blackout' },
      description: {
        th: 'ไฟดับเป็นพัก ๆ เห็นแค่น้ำที่เรืองแสง ต้องจำท่อให้ได้',
        en: 'The lights cut out now and then: only the glowing water shows.',
      },
    },
    {
      id: 'surge',
      name: { th: 'น้ำแรง', en: 'Surge' },
      description: {
        th: 'อยู่ ๆ น้ำก็พุ่งเร็วกว่าเดิม 2 เท่ากว่า นาน 3 วินาที',
        en: 'Every so often the water runs more than twice as fast for 3 seconds.',
      },
    },
  ],
  load: () => import('./index'),
};
