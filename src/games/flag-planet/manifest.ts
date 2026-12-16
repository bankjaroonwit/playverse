import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const flagPlanet: GameManifest = {
  id: 'flag-planet',
  emoji: '🪐',
  name: { th: 'ปักธงดาวหมุน', en: 'Flag Planet' },
  description: {
    th: 'แตะยิงธงขึ้นไปปักบนดาวเคราะห์ที่หมุนติ้ว ห้ามชนธงที่ปักไว้แล้ว! ปักครบไปดาวดวงต่อไป ทุก 5 ดวงเจอดาวบอส เล่นคนเดียวหรือผลัดกันแข่ง',
    en: 'Tap to launch flags into a spinning planet without hitting the ones already there. Plant them all to fly on; every fifth planet is a boss. Solo or take turns.',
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
      name: { th: 'ดาวหมุนไว', en: 'Fast spin' },
      description: { th: 'ดาวทุกดวงหมุนเร็วขึ้น 35%', en: 'Every planet spins 35% faster.' },
    },
    {
      id: 'chaos',
      name: { th: 'หมุนมั่ว', en: 'Chaos spin' },
      description: {
        th: 'ดาวกลับทิศและหยุดกระตุกตั้งแต่ดวงแรก',
        en: 'Planets reverse and stutter from the very first one.',
      },
    },
    {
      id: 'rocks',
      name: { th: 'เอเลี่ยนบุก', en: 'Alien invasion' },
      description: {
        th: 'ทุกดาวมีธงเอเลี่ยนขวางเพิ่มอีก 2 ผืน',
        en: 'Two extra alien flags in the way on every planet.',
      },
    },
  ],
  sessionLengthSec: [20, 300],
  load: () => import('./index'),
};
