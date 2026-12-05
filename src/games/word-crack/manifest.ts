import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const wordCrack: GameManifest = {
  id: 'word-crack',
  emoji: '🔠',
  name: { th: 'ไขรหัสคำ', en: 'Word Crack' },
  description: {
    th: 'ทายคำลับให้ได้ในไม่กี่ครั้ง ทุกช่องบอกใบ้ด้วยสี: เขียวถูกที่ เหลืองผิดที่ เทาไม่มี เล่นได้ทั้งไทยและอังกฤษ คนเดียวหรือแข่งกับเพื่อน',
    en: 'Crack the secret word in a few tries. Every tile is a colour clue: green right spot, yellow wrong spot, grey not there. Thai or English, solo or with friends.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1, keyboardOptional: true },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'lang',
      label: { th: 'ภาษาของคำ', en: 'Word language' },
      options: [
        opt('auto', 'ตามภาษาแอป', 'App language'),
        opt('th', 'ไทย', 'Thai'),
        opt('en', 'อังกฤษ', 'English'),
      ],
      default: 'auto',
    },
    {
      id: 'style',
      label: { th: 'แบบเล่นหลายคน', en: 'Group style' },
      options: [
        opt('same', 'ทายคำเดียวกัน', 'Same word'),
        opt('setter', 'ตั้งคำให้เพื่อน', 'Set for a friend'),
        opt('board', 'กระดานเดียวกัน', 'One board'),
      ],
      default: 'same',
    },
    {
      id: 'rounds',
      label: { th: 'จำนวนคำ', en: 'Words' },
      options: [opt('1', '1 คำ', '1'), opt('3', '3 คำ', '3'), opt('5', '5 คำ', '5')],
      default: '3',
    },
  ],
  modifiers: [
    {
      id: 'hard',
      name: { th: 'โหมดยาก', en: 'Hard mode' },
      description: {
        th: 'ตัวที่เปิดเจอแล้วต้องใช้ในการทายครั้งต่อไป',
        en: 'Letters you uncover must be used in later guesses.',
      },
    },
    {
      id: 'fewTries',
      name: { th: 'ทายได้ 5 ครั้ง', en: 'Five tries' },
      description: { th: 'ลดจาก 6 ครั้งเหลือ 5', en: 'Five guesses instead of six.' },
    },
    {
      id: 'timer',
      name: { th: 'จับเวลา', en: 'Timer' },
      description: {
        th: 'มีเวลา 2 นาทีต่อคำ (กระดานเดียวกัน: 40 วินาทีต่อตา)',
        en: '2 minutes per word (one board: 40 seconds per turn).',
      },
    },
  ],
  sessionLengthSec: [60, 900],
  load: () => import('./index'),
};
