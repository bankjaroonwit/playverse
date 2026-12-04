import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const quizMayhem: GameManifest = {
  id: 'quiz-mayhem',
  emoji: '🧠',
  name: { th: 'ตอบคำถามแข่งกัน', en: 'Quiz Battle' },
  description: {
    th: 'ควิซจับเวลา ตอบถูกและเร็วได้คะแนนมาก เล่นพร้อมกันบนจอเดียว (คนละโซน) หรือผลัดกันตอบลับ พร้อมตัวป่วนสลับคำตอบและคำถามหาย',
    en: 'Timed quiz — fast correct answers score more. Play at once on one screen (one zone each) or answer secretly in turns, with chaos modifiers.',
  },
  category: 'party',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'questions',
      label: { th: 'จำนวนข้อ', en: 'Questions' },
      options: [opt('5', '5 ข้อ', '5'), opt('10', '10 ข้อ', '10'), opt('15', '15 ข้อ', '15')],
      default: '10',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อข้อ', en: 'Time per question' },
      options: [opt('10', '10 วินาที', '10 s'), opt('15', '15 วินาที', '15 s'), opt('20', '20 วินาที', '20 s')],
      default: '15',
    },
  ],
  modifiers: [
    {
      id: 'shuffle',
      name: { th: 'สลับคำตอบ', en: 'Shuffled' },
      description: {
        th: 'แต่ละคนเห็นลำดับคำตอบไม่เหมือนกัน ลอกเพื่อนไม่ได้',
        en: 'Everyone sees the answers in a different order — no copying.',
      },
    },
    {
      id: 'blackout',
      name: { th: 'คำถามหาย', en: 'Blackout' },
      description: { th: 'คำถามหายไปหลัง 3 วินาที อ่านให้ไว!', en: 'The question disappears after 3 seconds.' },
    },
    {
      id: 'double',
      name: { th: 'ข้อสุดท้าย x2', en: 'Double final' },
      description: { th: 'ข้อสุดท้ายได้คะแนนสองเท่า', en: 'The last question is worth double.' },
    },
  ],
  sessionLengthSec: [60, 300],
  load: () => import('./index'),
};
