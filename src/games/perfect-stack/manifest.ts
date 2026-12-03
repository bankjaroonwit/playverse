import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/AttemptRunner';

export const perfectStack: GameManifest = {
  id: 'perfect-stack',
  emoji: '🎂',
  name: { th: 'ตึกเค้กเป๊ะเว่อร์', en: 'Perfect Stack' },
  description: {
    th: 'แตะวางชั้นเค้กให้ตรงกับชั้นล่าง ส่วนที่ล้นโดนตัด วางเป๊ะติดกันเค้กกว้างขึ้น ซ้อนให้สูงที่สุด! เล่นคนเดียวหรือผลัดกันแข่ง',
    en: 'Tap to drop cake layers right on top — overhangs get sliced. Perfect streaks widen it back. How high can you go? Solo or take turns.',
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
      id: 'fast',
      name: { th: 'มือไว', en: 'Fast hands' },
      description: { th: 'ชั้นเค้กเลื่อนเร็วขึ้น 45%', en: 'Layers slide 45% faster.' },
    },
    {
      id: 'narrow',
      name: { th: 'เค้กผอม', en: 'Skinny cake' },
      description: { th: 'เริ่มจากเค้กแคบกว่าเดิม', en: 'Start with a much narrower cake.' },
    },
    {
      id: 'wobbly',
      name: { th: 'จังหวะเพี้ยน', en: 'Wobbly' },
      description: { th: 'ความเร็วการเลื่อนเร่ง-ผ่อนไปมา', en: 'The slide speed surges and slows.' },
    },
  ],
  sessionLengthSec: [20, 300],
  load: () => import('./index'),
};
