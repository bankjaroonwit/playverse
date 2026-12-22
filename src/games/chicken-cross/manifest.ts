import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const chickenCross: GameManifest = {
  id: 'chicken-cross',
  emoji: '🐔',
  name: { th: 'ไก่ข้ามถนน', en: 'Chicken Cross' },
  description: {
    th: 'ปุ่มเดียว แตะเพื่อก้าว! พาไก่ข้ามถนน รางรถไฟ และคลองให้ถึงเส้นชัยก่อนเพื่อน โดนชนแล้วปลิวกลับไปเริ่มใหม่ เหยียบเพื่อนให้ถอยได้ด้วย เล่นพร้อมกัน 2–4 คน หรือคนเดียวสู้คอม',
    en: 'One button: tap to hop! Get your chicken over roads, rails and a canal before anyone else. Get hit and you fly back to the start; land on a friend to shove them back. 2–4 at once, or solo against the computer.',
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
  sessionLengthSec: [60, 300],
  settings: [
    {
      id: 'target',
      label: { th: 'แข่งถึงกี่แต้ม (ถึงเส้นชัยได้ 3)', en: 'Points to win (a finish is 3)' },
      options: [opt('9', '9 แต้ม', '9'), opt('15', '15 แต้ม', '15'), opt('21', '21 แต้ม', '21')],
      default: '9',
    },
    {
      id: 'traffic',
      label: { th: 'รถบนถนน', en: 'Traffic' },
      options: [
        opt('chill', 'ชิล ๆ', 'Chill'),
        opt('normal', 'ปกติ', 'Normal'),
        opt('crazy', 'กรุงเทพฯ ตอนเย็น', 'Bangkok rush hour'),
      ],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'rain',
      name: { th: 'ถนนลื่น', en: 'Slippery' },
      description: {
        th: 'ฝนตก! ก้าวทีหนึ่งอาจไถลไปอีก 1 ช่อง',
        en: 'It rains: a hop may slide one row further.',
      },
    },
    {
      id: 'dark',
      name: { th: 'ไฟดับ', en: 'Blackout' },
      description: {
        th: 'มืดทั้งถนน เห็นแค่แสงไฟหน้ารถกับรอบตัวไก่',
        en: 'Pitch dark but for headlights and a glow around each chicken.',
      },
    },
    {
      id: 'dog',
      name: { th: 'หมาไล่', en: 'Guard dog' },
      description: {
        th: 'ยืนที่เดิมเกิน 3 วินาที หมาจะวิ่งมางับ',
        en: 'Stand still for over 3 seconds and a dog comes for you.',
      },
    },
    {
      id: 'corn',
      name: { th: 'ข้าวโพดล่อใจ', en: 'Tempting corn' },
      description: {
        th: 'ข้าวโพดโผล่กลางถนน ยืนกินให้หมดได้ +1 แต้ม แต่ระวังรถ',
        en: 'Corn appears on the road: stand and eat it for +1, if you dare.',
      },
    },
  ],
  load: () => import('./index'),
};
