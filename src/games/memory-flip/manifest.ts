import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const memoryFlip: GameManifest = {
  id: 'memory-flip',
  emoji: '🃏',
  name: { th: 'เปิดไพ่จับคู่', en: 'Match the Pairs' },
  description: {
    th: 'เปิดการ์ดหาคู่ที่เหมือนกัน เจอคู่ได้แต้มและเปิดต่อ ผลัดกันเล่าหรือเล่นคนเดียวก็ได้ มีตัวป่วนการ์ดสลับที่และคู่ระเบิด',
    en: 'Flip cards to find matching pairs — a match scores and you go again. Take turns or play solo, with shuffles and bomb pairs.',
  },
  category: 'brain',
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
      id: 'size',
      label: { th: 'ขนาดกระดาน', en: 'Board' },
      options: [
        opt('small', 'เล็ก 4×4', 'Small 4×4'),
        opt('medium', 'กลาง 4×5', 'Medium 4×5'),
        opt('large', 'ใหญ่ 5×6', 'Large 5×6'),
      ],
      default: 'medium',
    },
    {
      id: 'theme',
      label: { th: 'ชุดการ์ด', en: 'Card set' },
      options: [
        opt('mix', 'สุ่ม', 'Random'),
        opt('animals', 'สัตว์', 'Animals'),
        opt('food', 'อาหาร', 'Food'),
        opt('space', 'อวกาศ', 'Space'),
        opt('sports', 'กีฬา', 'Sports'),
      ],
      default: 'mix',
    },
  ],
  modifiers: [
    {
      id: 'peek',
      name: { th: 'แอบดูก่อน', en: 'Peek' },
      description: {
        th: 'เปิดการ์ดทั้งหมดให้ดู 2.5 วินาทีตอนเริ่ม',
        en: 'All cards are shown for 2.5 s at the start.',
      },
    },
    {
      id: 'shuffle',
      name: { th: 'การ์ดสลับที่', en: 'Shuffle' },
      description: {
        th: 'เปิดผิดครบ 4 ครั้ง การ์ดที่เหลือสลับที่กัน',
        en: 'Every 4 misses the remaining cards swap places.',
      },
    },
    {
      id: 'bomb',
      name: { th: 'คู่ระเบิด', en: 'Bomb pair' },
      description: {
        th: 'มีการ์ดระเบิด 1 คู่ จับคู่ได้เสีย 100 แต้ม',
        en: 'One bomb pair — matching it costs 100 points.',
      },
    },
  ],
  sessionLengthSec: [60, 360],
  load: () => import('./index'),
};
