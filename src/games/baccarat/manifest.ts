import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const baccarat: GameManifest = {
  id: 'baccarat',
  emoji: '🃏',
  name: { th: 'บาคาร่า', en: 'Baccarat' },
  description: {
    th: 'บอทเป็นเจ้ามือ ทุกคนเลือกลงฝั่งเพลเยอร์ แบงเกอร์ หรือเสมอ แล้วลุ้นไพ่ไปพร้อมกัน นับแต้ม ไม่ใช้เงิน',
    en: 'A bot deals. Everyone bets on Player, Banker or Tie, then watch the cards together. Points only, no money.',
  },
  category: 'cards',
  modes: { solo: { minPlayers: 1, maxPlayers: 1 }, passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนตา', en: 'Rounds' },
      options: [opt('10', '10 ตา', '10'), opt('20', '20 ตา', '20'), opt('30', '30 ตา', '30')],
      default: '10',
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
