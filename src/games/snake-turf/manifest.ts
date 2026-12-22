import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const snakeTurf: GameManifest = {
  id: 'snake-turf',
  emoji: '🐍',
  name: { th: 'งูกินหางแย่งถิ่น', en: 'Snake Turf' },
  description: {
    th: 'ปุ่มเดียว! แตะเพื่อเลี้ยวกลับข้าง กดค้างเพื่อพุ่งตรง กินให้ตัวยาว หลอกเพื่อนมาชนตัวเรา แล้วยึดถิ่นทองไว้คนเดียว เล่นพร้อมกัน 2–4 คน หรือคนเดียวสู้งูคอม',
    en: 'One button: tap to curve the other way, hold to dash straight. Eat to grow, trick friends into hitting your body, and keep the golden patch to yourself. 2–4 at once, or solo against the computer.',
  },
  category: 'chaos',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 2 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [60, 130],
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาเล่น', en: 'Time' },
      options: [opt('60', '60 วินาที', '60 s'), opt('90', '90 วินาที', '90 s'), opt('120', '120 วินาที', '120 s')],
      default: '90',
    },
    {
      id: 'pace',
      label: { th: 'ความเร็วงู', en: 'Snake speed' },
      options: [
        opt('chill', 'ชิล ๆ', 'Chill'),
        opt('normal', 'ปกติ', 'Normal'),
        opt('crazy', 'งูติดจรวด', 'Rocket snakes'),
      ],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'wrap',
      name: { th: 'ทะลุกำแพง', en: 'Open walls' },
      description: {
        th: 'ไม่มีกำแพง ออกทางซ้ายไปโผล่ทางขวา',
        en: 'No walls: leave on the left, come back on the right.',
      },
    },
    {
      id: 'flip',
      name: { th: 'กลับทาง', en: 'Turnabout' },
      description: {
        th: 'ทุก 10 วินาที งูทุกตัวเลี้ยวกลับข้างเอง มีเตือนก่อน',
        en: 'Every 10 seconds all snakes suddenly curve the other way. You get a warning.',
      },
    },
    {
      id: 'poison',
      name: { th: 'เห็ดพิษ', en: 'Toadstools' },
      description: {
        th: 'กินเห็ดพิษเข้าไป ตัวหดเหลือครึ่งเดียว',
        en: 'Eat a toadstool and you shrink to half your length.',
      },
    },
    {
      id: 'squeeze',
      name: { th: 'กำแพงบีบ', en: 'Closing walls' },
      description: {
        th: 'สนามเล็กลงเรื่อย ๆ จนต้องเบียดกัน',
        en: 'The arena keeps shrinking until you are all on top of each other.',
      },
    },
  ],
  load: () => import('./index'),
};
