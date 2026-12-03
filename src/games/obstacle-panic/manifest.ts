import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/AttemptRunner';

export const obstaclePanic: GameManifest = {
  id: 'obstacle-panic',
  emoji: '🏃',
  name: { th: 'วิ่งฝ่าด่านป่วน', en: 'Obstacle Panic' },
  description: {
    th: 'วิ่งอัตโนมัติ กระโดดข้าม ก้มหลบ เก็บเหรียญ แล้วจู่ ๆ ปุ่มก็สลับข้าง ไฟดับ หรือเร่งเทอร์โบ! เล่นคนเดียวหรือผลัดกันแข่งระยะทาง',
    en: 'Auto-run, jump, duck and grab coins — then suddenly the controls swap, the lights go out or turbo kicks in! Solo or take turns.',
  },
  category: 'skill',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['landscape', 'portrait'],
  input: { minTouchPoints: 2 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  settings: [ATTEMPTS_SETTING],
  modifiers: [
    {
      id: 'chaos',
      name: { th: 'ป่วนสองเท่า', en: 'Double panic' },
      description: { th: 'เหตุการณ์ป่วนมาถี่ขึ้นเท่าตัว', en: 'Panic events come twice as often.' },
    },
    {
      id: 'oneHit',
      name: { th: 'ชีวิตเดียว', en: 'One life' },
      description: { th: 'ชนครั้งเดียวจบ', en: 'One bump and you are out.' },
    },
    {
      id: 'night',
      name: { th: 'วิ่งกลางคืน', en: 'Night run' },
      description: { th: 'มองเห็นแค่รอบตัว ตลอดทั้งรอบ', en: 'You can only see around yourself — the whole run.' },
    },
  ],
  sessionLengthSec: [20, 300],
  load: () => import('./index'),
};
