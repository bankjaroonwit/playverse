import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const flashNumber: GameManifest = {
  id: 'flash-number',
  emoji: '⚡',
  name: { th: 'ตาไวจำเลข', en: 'Flash Number' },
  description: {
    th: 'เลขโผล่มาแวบเดียวแล้วหายไป ตาต้องไว พิมพ์เลขที่เห็นให้ถูกทุกหลัก ยิ่งผ่านยิ่งเร็วและยิ่งยาว เล่นคนเดียวหรือผลัดกันแข่ง',
    en: 'A number flashes for a split second and vanishes. Type it back exactly — every hit is faster and longer. Solo or take turns.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'speed',
      label: { th: 'ความเร็ว', en: 'Speed' },
      options: [
        opt('normal', 'ปกติ (เริ่ม 0.7 วิ)', 'Normal (0.7 s)'),
        opt('fast', 'เร็ว (เริ่ม 0.45 วิ)', 'Fast (0.45 s)'),
        opt('insane', 'โหด (เริ่ม 0.26 วิ)', 'Insane (0.26 s)'),
      ],
      default: 'normal',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'jumpy',
      name: { th: 'เลขกระโดด', en: 'Jumpy' },
      description: {
        th: 'เลขโผล่ตรงไหนก็ได้บนการ์ด และขนาดไม่เท่ากัน',
        en: 'The number pops up anywhere on the card, at any size.',
      },
    },
    {
      id: 'noise',
      name: { th: 'เลขหลอก', en: 'Decoy digits' },
      description: {
        th: 'หลังเลขจริงหายไป จะมีเลขมั่ว ๆ ขึ้นมาทับให้สับสน',
        en: 'Random digits flash right after the real number to scramble your memory.',
      },
    },
  ],
  sessionLengthSec: [45, 600],
  load: () => import('./index'),
};
