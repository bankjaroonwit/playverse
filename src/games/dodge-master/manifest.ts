import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const dodgeMaster: GameManifest = {
  id: 'dodge-master',
  emoji: '☄️',
  name: { th: 'หลบหินตก', en: 'Dodge the Rocks' },
  description: {
    th: 'ลากนิ้วหลบหินที่ตกจากฟ้า เก็บดาวและหัวใจ ยิ่งรอดนานหินยิ่งตกถี่ เล่นคนเดียวหรือผลัดกันแข่งคะแนน',
    en: 'Slide to dodge rocks falling from the sky, grab stars and hearts. The longer you last, the wilder it gets. Solo or take turns.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  settings: [ATTEMPTS_SETTING],
  modifiers: [
    {
      id: 'oneHit',
      name: { th: 'ชีวิตเดียว', en: 'One life' },
      description: { th: 'โดนครั้งเดียวจบ', en: 'One hit and you are out.' },
    },
    {
      id: 'wind',
      name: { th: 'ลมแรง', en: 'Windy' },
      description: { th: 'ลมพัดของที่ตกให้เฉไปมา', en: 'Wind pushes falling things sideways.' },
    },
    {
      id: 'giant',
      name: { th: 'หินยักษ์', en: 'Boulders' },
      description: { th: 'หินใหญ่ขึ้น 60%', en: 'Rocks are 60% bigger.' },
    },
  ],
  sessionLengthSec: [20, 300],
  load: () => import('./index'),
};
