import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const revolverRoulette: GameManifest = {
  id: 'revolver-roulette',
  emoji: '🔫',
  name: { th: 'ลุ้นลูกโม่', en: 'Revolver Roulette' },
  description: {
    th: 'ส่งปืนลูกโม่การ์ตูนวนรอบวง กดไกแล้วลุ้นว่าจะ "แชะ" หรือ "ปัง!" ยิ่งรอดมาก โอกาสโดนยิ่งสูง เหลือคนสุดท้ายชนะรอบ',
    en: 'Pass the cartoon revolver round the circle. Pull the trigger: click or BANG? Every click raises the odds. Last one standing wins the round.',
  },
  category: 'party',
  modes: { passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: [opt('1', '1 รอบ', '1'), opt('3', '3 รอบ', '3'), opt('5', '5 รอบ', '5')],
      default: '3',
    },
    {
      id: 'bullets',
      label: { th: 'กระสุน', en: 'Bullets' },
      options: [opt('1', '1 นัด', '1'), opt('2', '2 นัด', '2')],
      default: '1',
    },
  ],
  modifiers: [
    {
      id: 'blind',
      name: { th: 'ไม่บอกโอกาส', en: 'Blind odds' },
      description: {
        th: 'ซ่อนแถบโอกาสโดน ต้องนับเอาเอง',
        en: 'Hide the odds meter. Count the clicks yourself.',
      },
    },
    {
      id: 'noSpin',
      name: { th: 'ห้ามหมุน', en: 'No spins' },
      description: {
        th: 'ไม่มีปุ่มหมุนลูกโม่ หนีโอกาสที่สูงขึ้นไม่ได้',
        en: 'No spin button: no escaping the rising odds.',
      },
    },
    {
      id: 'dares',
      name: { th: 'บทลงโทษ', en: 'Forfeits' },
      description: { th: 'คนโดนปังต้องทำบทลงโทษขำ ๆ', en: 'Whoever gets the bang does a silly forfeit.' },
    },
  ],
  sessionLengthSec: [60, 420],
  load: () => import('./index'),
};
