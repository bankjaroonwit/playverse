import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const minesweeper: GameManifest = {
  id: 'minesweeper',
  emoji: '💣',
  name: { th: 'กู้ระเบิด', en: 'Minesweeper' },
  description: {
    th: 'เปิดช่องที่ไม่มีระเบิดให้หมด ตัวเลขบอกว่ารอบ ๆ มีระเบิดกี่ลูก เล่นคนเดียวแข่งกับเวลา หรือผลัดกันเปิดกับเพื่อน ใครเหยียบระเบิดตกรอบ',
    en: 'Open every cell without a mine; numbers tell how many mines are next to them. Race the clock alone, or take turns with friends: hit a mine and you are out.',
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
      id: 'size',
      label: { th: 'ขนาดกระดาน', en: 'Board' },
      options: [
        opt('small', 'เล็ก 8×10 · 12 ลูก', 'Small 8×10 · 12 mines'),
        opt('medium', 'กลาง 10×14 · 24 ลูก', 'Medium 10×14 · 24 mines'),
        opt('large', 'ใหญ่ 12×18 · 42 ลูก', 'Large 12×18 · 42 mines'),
      ],
      default: 'small',
    },
  ],
  sessionLengthSec: [60, 600],
  load: () => import('./index'),
};
