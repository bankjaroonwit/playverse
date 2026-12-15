import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const eightBall: GameManifest = {
  id: 'eight-ball',
  emoji: '🎱',
  name: { th: 'พูล 8 บอล', en: '8-Ball Pool' },
  description: {
    th: 'แทงพูลกติกา 8 บอล ลากนิ้วหมุนเพื่อเล็ง ดึงแถบแรงด้านขวาเพื่อแทง ลงลูกกลุ่มตัวเอง (ลูกเต็มหรือลูกลาย) ให้หมดแล้วปิดด้วยลูก 8 เล่นคนเดียวสู้คอม หรือผลัดกันแทง 2 คน',
    en: 'Eight-ball pool: drag round the cue ball to aim, pull the power bar to shoot. Clear your group (solids or stripes), then sink the 8. Play the computer, or take turns with a friend.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 2 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  settings: [
    {
      id: 'difficulty',
      label: { th: 'ความเก่งของคอม', en: 'Computer level' },
      options: [opt('normal', 'ปกติ', 'Normal'), opt('easy', 'ง่าย', 'Easy'), opt('hard', 'ยาก', 'Hard')],
      default: 'normal',
    },
    {
      id: 'guide',
      label: { th: 'เส้นช่วยเล็ง', en: 'Aiming guide' },
      options: [
        opt('on', 'เปิด (เห็นทางลูก)', 'On (show where balls go)'),
        opt('off', 'ปิด (เห็นแค่เส้นตรง)', 'Off (straight line only)'),
      ],
      default: 'on',
    },
  ],
  modifiers: [
    {
      id: 'bigPockets',
      name: { th: 'หลุมยักษ์', en: 'Giant pockets' },
      description: { th: 'หลุมกว้างขึ้น 40% ลงง่ายขึ้นเยอะ', en: 'Pockets 40% wider: much easier to sink.' },
    },
    {
      id: 'bumpers',
      name: { th: 'ปุ่มเด้ง', en: 'Bumpers' },
      description: {
        th: 'มีปุ่มเด้ง 2 ปุ่มกลางโต๊ะ ลูกชนแล้วกระเด็นแรง',
        en: 'Two bumpers mid-table fling balls away.',
      },
    },
    {
      id: 'bouncy',
      name: { th: 'ขอบสปริง', en: 'Springy cushions' },
      description: {
        th: 'ขอบโต๊ะเด้งแทบไม่เสียแรง ลูกวิ่งวนทั้งโต๊ะ',
        en: 'Cushions barely slow the balls: they fly round the table.',
      },
    },
    {
      id: 'shotClock',
      name: { th: 'แทงไว', en: 'Speed pool' },
      description: {
        th: 'เหลือเวลาเล็งแค่ 10 วินาที หมดเวลาแทงให้อัตโนมัติ',
        en: 'Only 10 s to aim; then the shot is played for you.',
      },
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
