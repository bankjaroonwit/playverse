import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const trueOrFake: GameManifest = {
  id: 'true-or-fake',
  emoji: '🤔',
  name: { th: 'จริงหรือมั่ว?', en: 'True or Fake?' },
  description: {
    th: 'ข้อเท็จจริงแปลกๆ ปนกับเรื่องมั่วที่ฟังดูน่าเชื่อ ทายว่าข้อไหนจริง กดมั่นใจเพื่อเอาแต้มสองเท่า แต่ผิดโดนหัก! เฉลยพร้อมเหตุผลทุกข้อ',
    en: 'Weird facts mixed with convincing myths. Guess which are true, go "sure" for double points — but lose points if wrong. Every answer comes with the reason.',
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
      label: { th: 'จำนวนข้อ', en: 'Statements' },
      options: [opt('8', '8 ข้อ', '8'), opt('12', '12 ข้อ', '12'), opt('20', '20 ข้อ', '20')],
      default: '12',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อข้อ', en: 'Time each' },
      options: [opt('10', '10 วินาที', '10 s'), opt('15', '15 วินาที', '15 s'), opt('20', '20 วินาที', '20 s')],
      default: '15',
    },
    {
      id: 'topic',
      label: { th: 'หมวด', en: 'Topic' },
      options: [
        opt('mix', 'คละทุกหมวด', 'Mixed'),
        opt('animals', 'สัตว์', 'Animals'),
        opt('body', 'ร่างกายคน', 'Human body'),
        opt('space', 'อวกาศ', 'Space'),
        opt('history', 'ประวัติศาสตร์', 'History'),
        opt('food', 'อาหาร', 'Food'),
        opt('thailand', 'ประเทศไทย', 'Thailand'),
      ],
      default: 'mix',
    },
  ],
  sessionLengthSec: [90, 480],
  load: () => import('./index'),
};
