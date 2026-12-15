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
  modifiers: [
    {
      id: 'moreMines',
      name: { th: 'ระเบิดเพิ่ม', en: 'More mines' },
      description: { th: 'ระเบิดมากขึ้นอีก 40%', en: '40% more mines on the board.' },
    },
    {
      id: 'fog',
      name: { th: 'หมอกลง', en: 'Fog' },
      description: {
        th: 'ตัวเลขที่เปิดแล้วจะโดนหมอกบังหลัง 4 วินาที แตะช่องนั้นเพื่อเป่าหมอกออก',
        en: 'Numbers fade into fog after 4 s. Tap one to blow the fog away.',
      },
    },
    {
      id: 'itchy',
      name: { th: 'มือลั่น', en: 'Itchy finger' },
      description: {
        th: 'คิดนานเกิน 8 วินาที นิ้วลั่นเปิดช่องสุ่มให้เอง',
        en: 'Think longer than 8 s and a random cell opens by itself.',
      },
    },
    {
      id: 'lucky',
      name: { th: 'ใบโคลเวอร์', en: 'Lucky clover' },
      description: {
        th: 'เปิดช่องได้บางครั้งจะเจอระเบิดให้ 1 ลูก ปักธงให้ฟรี',
        en: 'Sometimes a move finds a mine for you and flags it.',
      },
    },
  ],
  sessionLengthSec: [60, 600],
  load: () => import('./index'),
};
