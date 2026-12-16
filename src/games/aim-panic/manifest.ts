import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const aimPanic: GameManifest = {
  id: 'aim-panic',
  emoji: '🎯',
  name: { th: 'แตะเป้า', en: 'Tap the Target' },
  description: {
    th: 'เป้าโผล่ทั่วจอแล้วหดหาย แตะให้โดนกลางเป้าเร็ว ๆ ต่อคอมโบให้ยาว ระวังเป้าระเบิด! เล่นคนเดียวหรือผลัดกันทำคะแนน',
    en: 'Targets pop up everywhere and shrink away. Hit them dead-centre, keep the combo, dodge the bombs! Solo or take turns.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาต่อครั้ง', en: 'Time per run' },
      options: ['20', '30', '45'].map((v) => ({ value: v, label: { th: `${v} วินาที`, en: `${v} s` } })),
      default: '30',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'moving',
      name: { th: 'เป้าเคลื่อนที่', en: 'Moving targets' },
      description: { th: 'เป้าลอยไปมา', en: 'Targets drift around.' },
    },
    {
      id: 'tiny',
      name: { th: 'เป้าจิ๋ว', en: 'Tiny targets' },
      description: { th: 'เป้าเล็กลงเกือบครึ่ง', en: 'Targets are much smaller.' },
    },
    {
      id: 'decoys',
      name: { th: 'ระเบิดเยอะ', en: 'Bomb storm' },
      description: { th: 'เป้าระเบิดโผล่บ่อยขึ้นสองเท่า', en: 'Twice as many bomb targets.' },
    },
  ],
  sessionLengthSec: [25, 300],
  load: () => import('./index'),
};
