import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const laserMirror: GameManifest = {
  id: 'laser-mirror',
  emoji: '🔦',
  name: { th: 'เลเซอร์กระจก', en: 'Laser Mirrors' },
  description: {
    th: 'วางกระจกเอียงซ้ายเอียงขวาให้แสงเลเซอร์สะท้อนไปโดนคริสตัลครบทุกดวง ด่านหลังมีหลายสี บางดวงต้องผสม 2 สี มีแท่งแยกแสงด้วย ด่านสุ่มใหม่ทุกครั้งและแก้ได้ทุกด่าน เล่นคนเดียว ผลัดกัน หรือแข่ง 2 คน',
    en: 'Place mirrors to bounce laser light into every crystal. Later stages bring more colours, crystals that want two at once, and beam splitters. New stages every time, all solvable. Solo, pass & play or a 2-player race.',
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
  sessionLengthSec: [60, 1500],
  settings: [
    {
      id: 'stages',
      label: { th: 'จำนวนด่าน', en: 'Stages' },
      options: [opt('3', '3 ด่าน', '3'), opt('5', '5 ด่าน', '5'), opt('8', '8 ด่าน', '8')],
      default: '5',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('easy', 'ง่าย (กระจก 2–4 บาน)', 'Easy (2–4 mirrors)'),
        opt('normal', 'กลาง (3–6 บาน)', 'Normal (3–6 mirrors)'),
        opt('hard', 'ยาก (5–7 บาน)', 'Hard (5–7 mirrors)'),
      ],
      default: 'easy',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อด่าน', en: 'Time per stage' },
      options: [opt('60', '1 นาที', '1 min'), opt('180', '3 นาที', '3 min'), opt('300', '5 นาที', '5 min')],
      default: '180',
    },
  ],
  modifiers: [
    {
      id: 'blind',
      name: { th: 'ยิงถึงจะเห็น', en: 'Fire to see' },
      description: {
        th: 'ไม่เห็นแสงระหว่างวางกระจก ต้องคิดในหัวแล้วกดยิง ยิงพลาดเสีย 20 แต้ม',
        en: 'No light while you build: picture it, then fire. A miss costs 20.',
      },
    },
    {
      id: 'flip',
      name: { th: 'กระจกพลิกเอง', en: 'Flipping mirrors' },
      description: {
        th: 'กระจกที่วางไว้สั่นแล้วพลิกกลับด้านเองเป็นระยะ',
        en: 'Now and then one of your mirrors shakes and flips by itself.',
      },
    },
    {
      id: 'moth',
      name: { th: 'ผีเสื้อบังแสง', en: 'Moth' },
      description: {
        th: 'ผีเสื้อบินมาเกาะขวางลำแสง แตะไล่ก่อนแสงถึงจะผ่านได้',
        en: 'A moth lands in the beam and blocks it. Tap it away.',
      },
    },
    {
      id: 'glued',
      name: { th: 'กระจกติดกาว', en: 'Glued mirrors' },
      description: {
        th: 'มีกระจกตรึงกับกระดานเพิ่มมา 3 บาน ขยับไม่ได้ อาจช่วยหรืออาจขวาง',
        en: 'Three extra mirrors are glued to the board. They may help or get in the way.',
      },
    },
  ],
  load: () => import('./index'),
};
