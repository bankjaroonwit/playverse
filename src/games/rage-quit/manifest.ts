import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const rageQuit: GameManifest = {
  id: 'rage-quit',
  emoji: '😡',
  name: { th: 'กระโดดผ่านด่านโหด', en: 'Hardcore Jumps' },
  description: {
    th: 'เกมกระโดดสุดโหด 8 ด่าน พื้นหลอก หนามแอบ เลื่อยวิ่ง บล็อกกะพริบ ตายได้ไม่จำกัดแต่เวลามีจำกัด ใครไปได้ไกลสุดชนะ เล่นคนเดียวหรือผลัดกัน',
    en: 'A mean 8-level platformer: fake floors, sneaky spikes, saws, blinking blocks. Unlimited lives, limited time — get the furthest! Solo or take turns.',
  },
  category: 'weird',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['landscape'],
  input: { minTouchPoints: 2 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาต่อครั้ง', en: 'Time per run' },
      options: ['60', '90', '120'].map((v) => ({ value: v, label: { th: `${v} วินาที`, en: `${v} s` } })),
      default: '90',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'skipTutorial',
      name: { th: 'ข้ามด่านง่าย', en: 'Skip the easy ones' },
      description: { th: 'เริ่มที่ด่าน 3 เลย', en: 'Start straight at level 3.' },
    },
  ],
  sessionLengthSec: [60, 400],
  load: () => import('./index'),
};
