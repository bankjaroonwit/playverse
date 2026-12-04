import type { GameManifest } from '@/core/game/contract';

export const drawGuess: GameManifest = {
  id: 'draw-guess',
  emoji: '🎨',
  name: { th: 'วาดภาพทายคำ', en: 'Draw & Guess' },
  description: {
    th: 'ผลัดกันวาดคำลับบนมือถือ คนอื่นตะโกนทาย คนวาดแตะเลือกคนที่ทายถูก ยิ่งทายไวยิ่งได้เยอะ เล่นได้ 2–8 คน',
    en: 'Take turns drawing a secret word; everyone else shouts guesses and the artist taps who got it. Faster guesses score more. 2–8 players.',
  },
  category: 'party',
  modes: { hybrid: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1, drawing: true },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาวาด', en: 'Drawing time' },
      options: ['45', '60', '90'].map((v) => ({ value: v, label: { th: `${v} วินาที`, en: `${v} s` } })),
      default: '60',
    },
    {
      id: 'rounds',
      label: { th: 'วาดคนละกี่ครั้ง', en: 'Turns each' },
      options: ['1', '2'].map((v) => ({ value: v, label: { th: `${v} ครั้ง`, en: v } })),
      default: '1',
    },
  ],
  modifiers: [
    {
      id: 'fading',
      name: { th: 'หมึกจางหาย', en: 'Fading ink' },
      description: { th: 'เส้นที่วาดจะค่อย ๆ หายไปใน 4 วินาที', en: 'Lines fade away after 4 seconds.' },
    },
    {
      id: 'tiny',
      name: { th: 'ดินสอจิ๋ว', en: 'Tiny pencil' },
      description: { th: 'ใช้ได้แต่เส้นบางเฉียบ', en: 'Only a super-thin line.' },
    },
    {
      id: 'mono',
      name: { th: 'ขาวดำ', en: 'Black & white' },
      description: { th: 'มีแต่สีดำ', en: 'Black ink only.' },
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
