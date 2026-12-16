import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const clickageddon: GameManifest = {
  id: 'clickageddon',
  emoji: '🔴',
  name: { th: 'กดเก็บเหรียญ', en: 'Coin Tapper' },
  description: {
    th: 'กดปุ่มแดงรัว ๆ หาเหรียญ ซื้ออัปเกรด แล้วรับมือความวุ่นวาย ปุ่มหนี ฝนเหรียญ สรรพากรบุก! ใครหาเหรียญได้มากสุดในเวลาที่กำหนดชนะ',
    en: 'Smash the red button, buy upgrades, survive the chaos — runaway button, coin rain, the taxman! Most coins earned in time wins.',
  },
  category: 'weird',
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
      label: { th: 'เวลาต่อครั้ง', en: 'Time per run' },
      options: ['30', '45', '60'].map((v) => ({ value: v, label: { th: `${v} วินาที`, en: `${v} s` } })),
      default: '45',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'chaos',
      name: { th: 'วุ่นวายสองเท่า', en: 'Double chaos' },
      description: { th: 'เหตุการณ์ป่วนมาถี่เกือบเท่าตัว', en: 'Chaos events come almost twice as often.' },
    },
    {
      id: 'greedyTax',
      name: { th: 'สรรพากรโหด', en: 'Greedy taxman' },
      description: { th: 'ถ้าไล่ไม่ทัน โดนเก็บครึ่งกระเป๋า', en: 'If he gets you, he takes half your wallet.' },
    },
    {
      id: 'noShop',
      name: { th: 'กดล้วน ๆ', en: 'Pure tapping' },
      description: {
        th: 'ไม่มีร้านค้า นิ้วแรงขึ้นเองทุก 10 วินาที',
        en: 'No shop — your finger gets stronger every 10 s.',
      },
    },
  ],
  sessionLengthSec: [30, 300],
  load: () => import('./index'),
};
