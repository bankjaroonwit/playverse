import type { GameManifest } from '@/core/game/contract';

export const physicsChaos: GameManifest = {
  id: 'physics-chaos',
  emoji: '💥',
  name: { th: 'ฟิสิกส์ป่วน', en: 'Physics Chaos' },
  description: {
    th: 'ซูโม่ตัวกลมบนเวทีลอยฟ้า ลูกศรหมุนตลอดเวลา แตะเพื่อพุ่ง ชนเพื่อนให้ตกเวที! คุมยาก ฮาแน่นอน เล่นพร้อมกันได้ถึง 4 คน หรือสู้บอทคนเดียว',
    en: 'Blob sumo on a floating arena. Your arrow never stops spinning — tap to dash and knock everyone off. Up to 4 players, or solo against bots.',
  },
  category: 'chaos',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
  },
  orientations: ['landscape'],
  input: { minTouchPoints: 2 },
  engine: 'physics',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'wins',
      label: { th: 'ชนะกี่รอบถึงชนะเกม', en: 'Round wins needed' },
      options: ['1', '2', '3'].map((v) => ({ value: v, label: { th: `${v} รอบ`, en: v } })),
      default: '2',
    },
  ],
  modifiers: [
    {
      id: 'ice',
      name: { th: 'พื้นน้ำแข็ง', en: 'Ice floor' },
      description: { th: 'ลื่นปรื๊ด หยุดยาก', en: 'Slippery — hard to stop.' },
    },
    {
      id: 'giant',
      name: { th: 'ตัวยักษ์', en: 'Giants' },
      description: { th: 'ทุกคนตัวใหญ่ขึ้น เวทีแคบลงทันตา', en: 'Everyone is bigger — the arena feels tiny.' },
    },
    {
      id: 'bumpers',
      name: { th: 'กันชนเด้ง', en: 'Bumpers' },
      description: { th: 'มีกันชนเด้งกลางเวที 3 อัน', en: 'Three bouncy bumpers in the arena.' },
    },
  ],
  sessionLengthSec: [45, 180],
  load: () => import('./index'),
};
