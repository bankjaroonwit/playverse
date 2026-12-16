import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const numberMayhem: GameManifest = {
  id: 'number-mayhem',
  emoji: '🔢',
  name: { th: 'บวกเลขให้ได้เป้า', en: 'Make the Sum' },
  description: {
    th: 'ลากเส้นผ่านตัวเลขที่ติดกันให้รวมได้เท่าเป้าหมายพอดี ต่อยาวแต้มยิ่งเยอะ ทำได้เวลาเพิ่ม เล่นคนเดียวหรือผลัดกันแข่ง',
    en: 'Drag through touching numbers to hit the exact target. Longer chains score more and buy time. Solo or take turns.',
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
      id: 'time',
      label: { th: 'เวลาเริ่มต้น', en: 'Starting time' },
      options: ['45', '60', '90'].map((v) => ({ value: v, label: { th: `${v} วินาที`, en: `${v} s` } })),
      default: '60',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'negatives',
      name: { th: 'เลขติดลบ', en: 'Negatives' },
      description: { th: 'มีเลขติดลบปนมา คิดหนักขึ้น', en: 'Negative tiles join the board.' },
    },
    {
      id: 'big',
      name: { th: 'เป้าใหญ่', en: 'Big targets' },
      description: { th: 'เป้าหมาย 14 ขึ้นไป ต้องต่อยาว', en: 'Targets start at 14 — build long chains.' },
    },
    {
      id: 'noBonus',
      name: { th: 'ไม่มีเวลาแถม', en: 'No extra time' },
      description: { th: 'ทำได้ก็ไม่ได้เวลาเพิ่ม', en: 'Solving no longer adds time.' },
    },
  ],
  sessionLengthSec: [45, 360],
  load: () => import('./index'),
};
