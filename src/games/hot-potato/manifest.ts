import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const hotPotato: GameManifest = {
  id: 'hot-potato',
  emoji: '💣',
  name: { th: 'ส่งระเบิด', en: 'Pass the Bomb' },
  description: {
    th: 'ส่งมือถือที่มีระเบิดเวลาต่อกันรอบวง ต้องทำภารกิจจิ๋วให้เสร็จก่อนถึงจะส่งได้ ไม่มีใครรู้ว่าระเบิดจะตูมเมื่อไร!',
    en: 'Pass the phone-bomb around the circle — finish a tiny task before you can pass. Nobody knows when it will blow!',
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
      options: [opt('3', '3 รอบ', '3'), opt('5', '5 รอบ', '5'), opt('7', '7 รอบ', '7')],
      default: '5',
    },
    {
      id: 'fuse',
      label: { th: 'ความยาวชนวน', en: 'Fuse' },
      options: [opt('short', 'สั้น', 'Short'), opt('normal', 'ปกติ', 'Normal'), opt('long', 'ยาว', 'Long')],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'hard',
      name: { th: 'ภารกิจโหด', en: 'Hard tasks' },
      description: {
        th: 'แตะเยอะขึ้น ตัวเลือกมากขึ้น เลขคูณแทนเลขบวก',
        en: 'More taps, more choices, times tables.',
      },
    },
    {
      id: 'reverse',
      name: { th: 'กลับทิศ', en: 'Reverse' },
      description: { th: 'บางครั้งทิศการส่งกลับด้านกะทันหัน', en: 'Sometimes the passing direction flips.' },
    },
    {
      id: 'dares',
      name: { th: 'บทลงโทษ', en: 'Forfeits' },
      description: { th: 'คนโดนระเบิดต้องทำบทลงโทษขำ ๆ', en: 'Whoever gets blown up does a silly forfeit.' },
    },
  ],
  sessionLengthSec: [90, 420],
  load: () => import('./index'),
};
