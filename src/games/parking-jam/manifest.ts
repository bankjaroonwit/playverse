import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const parkingJam: GameManifest = {
  id: 'parking-jam',
  emoji: '🚕',
  name: { th: 'ลานจอดรถติดแหง็ก', en: 'Parking Jam' },
  description: {
    th: 'แท็กซี่ชมพูออกจากลานไม่ได้เพราะรถจอดขวางเต็มไปหมด! ลากรถเดินหน้าถอยหลังเปิดทางไปประตู ยิ่งใช้น้อยครั้งยิ่งได้ดาว มี 330 ลานที่ออกได้จริงทุกลาน เล่นคนเดียว ผลัดกัน หรือแข่ง 2 คนลานเดียวกัน',
    en: 'The pink taxi is boxed in! Slide cars back and forth to clear a way to the gate, in as few moves as you can. 330 car parks, every one solvable. Solo, pass & play or a 2-player race on the same lot.',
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
      id: 'lots',
      label: { th: 'จำนวนลาน', en: 'Car parks' },
      options: [opt('3', '3 ลาน', '3'), opt('5', '5 ลาน', '5'), opt('8', '8 ลาน', '8')],
      default: '3',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('easy', 'ง่าย (4–8 ครั้ง)', 'Easy (4–8 moves)'),
        opt('normal', 'กลาง (9–14 ครั้ง)', 'Normal (9–14 moves)'),
        opt('hard', 'ยาก (15 ครั้งขึ้นไป)', 'Hard (15+ moves)'),
      ],
      default: 'easy',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อลาน', en: 'Time per lot' },
      options: [opt('60', '1 นาที', '1 min'), opt('180', '3 นาที', '3 min'), opt('300', '5 นาที', '5 min')],
      default: '180',
    },
  ],
  modifiers: [
    {
      id: 'cat',
      name: { th: 'แมวนอนบนรถ', en: 'Napping cat' },
      description: {
        th: 'แมวขึ้นมานอนบนรถ คันนั้นเลื่อนไม่ได้ แตะ 3 ทีเพื่อไล่ หรือรอให้มันตื่นเอง',
        en: 'A cat naps on a car and it cannot move. Tap 3 times to shoo it, or wait.',
      },
    },
    {
      id: 'guard',
      name: { th: 'ยามเป่านกหวีด', en: 'Whistling guard' },
      description: {
        th: 'ยามเดินมาตรวจเป็นระยะ ตอนขึ้นว่า "หยุด!" ใครแตะรถโดนใบสั่ง −30 แต้ม',
        en: 'The guard drops by. Touch a car while the sign says STOP and it is a ticket: −30.',
      },
    },
    {
      id: 'ice',
      name: { th: 'พื้นลื่น', en: 'Icy ground' },
      description: {
        th: 'รถไถลยาวจนกว่าจะชนอะไรสักอย่าง หยุดกลางทางไม่ได้',
        en: 'Cars slide until something stops them: no stopping halfway.',
      },
    },
    {
      id: 'fuel',
      name: { th: 'น้ำมันใกล้หมด', en: 'Low fuel' },
      description: {
        th: 'เลื่อนรถได้จำกัดครั้งและย้อนไม่ได้ น้ำมันหมดก่อนออก รถถูกลากกลับที่เดิม −30 แต้ม',
        en: 'Limited moves and no undo. Run dry and everything is towed back: −30.',
      },
    },
  ],
  load: () => import('./index'),
};
