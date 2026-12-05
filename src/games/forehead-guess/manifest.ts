import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const foreheadGuess: GameManifest = {
  id: 'forehead-guess',
  emoji: '🙆',
  name: { th: 'ใบ้คำแปะหน้าผาก', en: 'Forehead Guess' },
  description: {
    th: 'แปะมือถือไว้ที่หน้าผาก ให้เพื่อนช่วยใบ้คำบนจอ ก้มหน้าเมื่อทายถูก เงยหน้าเพื่อข้าม ทายให้ได้มากที่สุดก่อนหมดเวลา เล่นได้ 2–8 คน',
    en: 'Hold the phone to your forehead while friends give clues for the word on screen. Tip down when you get it, tip up to skip. 2–8 players.',
  },
  category: 'party',
  modes: { passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาต่อตา', en: 'Time per turn' },
      options: ['45', '60', '90'].map((v) => opt(v, `${v} วินาที`, `${v} s`)),
      default: '60',
    },
    {
      id: 'rounds',
      label: { th: 'ทายคนละกี่ตา', en: 'Turns each' },
      options: [opt('1', '1 ตา', '1'), opt('2', '2 ตา', '2'), opt('3', '3 ตา', '3')],
      default: '1',
    },
  ],
  modifiers: [
    {
      id: 'mime',
      name: { th: 'ใบ้ท่าทาง', en: 'Mime only' },
      description: { th: 'เพื่อนต้องใบ้ด้วยท่าทางเท่านั้น ห้ามพูด', en: 'Clues must be acted out, no talking.' },
    },
    {
      id: 'fewSkips',
      name: { th: 'ข้ามได้ 3 ครั้ง', en: 'Three skips' },
      description: { th: 'แต่ละตาข้ามคำได้แค่ 3 ครั้ง', en: 'Only three skips per turn.' },
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
