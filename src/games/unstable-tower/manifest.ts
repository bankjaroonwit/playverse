import type { GameManifest } from '@/core/game/contract';

export const unstableTower: GameManifest = {
  id: 'unstable-tower',
  emoji: '🏗️',
  name: { th: 'ซ้อนตึกห้ามล้ม', en: 'Tower Stack' },
  description: {
    th: 'เครนแกว่งไปมา แตะปล่อยบล็อกซ้อนเป็นตึกด้วยฟิสิกส์จริง! เล่นคนเดียวซ้อนให้สูงสุด หรือผลัดกันซ้อนตึกเดียวกัน ใครทำถล่มแพ้',
    en: 'A swinging crane and real physics — tap to drop blocks and stack a tower! Solo for height, or take turns on one tower: topple it and you lose.',
  },
  category: 'chaos',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'physics',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ (หลายคน)', en: 'Rounds (multiplayer)' },
      options: ['3', '5'].map((v) => ({ value: v, label: { th: `${v} รอบ`, en: v } })),
      default: '3',
    },
  ],
  modifiers: [
    {
      id: 'wind',
      name: { th: 'ลมพัด', en: 'Windy' },
      description: { th: 'ลมดันบล็อกที่กำลังร่วงให้เฉ', en: 'Wind nudges the falling block.' },
    },
    {
      id: 'slippery',
      name: { th: 'บล็อกลื่น', en: 'Slippery' },
      description: { th: 'บล็อกลื่นไถลง่าย', en: 'Blocks slide easily.' },
    },
    {
      id: 'wild',
      name: { th: 'บล็อกพิสดาร', en: 'Wild blocks' },
      description: {
        th: 'มีลูกบอลกับสามเหลี่ยม และเครนเร็วขึ้น',
        en: 'Balls and wedges join in; the crane is faster.',
      },
    },
  ],
  sessionLengthSec: [60, 420],
  load: () => import('./index'),
};
