import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const pokDeng: GameManifest = {
  id: 'pok-deng',
  emoji: '🎴',
  name: { th: 'ป๊อกเด้ง', en: 'Pok Deng' },
  description: {
    th: 'ไพ่ป๊อกเด้งนับแต้ม ไม่ใช้เงิน ส่งมือถือดูไพ่ทีละคน จั่วหรือไม่จั่ว แล้วเปิดสู้เจ้ามือ แอปคิดแต้ม เด้ง และตองให้เอง',
    en: 'Thai Pok Deng for points, no money. Pass the phone to see your cards, draw or stay, then beat the dealer. The app counts everything.',
  },
  category: 'cards',
  modes: { solo: { minPlayers: 1, maxPlayers: 1 }, passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'dealer',
      label: { th: 'เจ้ามือ', en: 'Dealer' },
      options: [
        opt('app', 'แอปเป็นเจ้ามือ', 'The app deals'),
        opt('rotate', 'ผลัดกันเป็นเจ้ามือ', 'Take turns dealing'),
      ],
      default: 'app',
    },
    {
      id: 'rounds',
      label: { th: 'จำนวนตา', en: 'Rounds' },
      options: [opt('5', '5 ตา', '5'), opt('10', '10 ตา', '10'), opt('15', '15 ตา', '15')],
      default: '10',
    },
  ],
  sessionLengthSec: [180, 1200],
  load: () => import('./index'),
};
