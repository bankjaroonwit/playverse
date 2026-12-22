import type { GameManifest } from '@/core/game/contract';
import { GENRE_SETTING, SONGS_SETTING } from '../_shared/songCategories';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const lyricGuess: GameManifest = {
  id: 'lyric-guess',
  emoji: '🎤',
  name: { th: 'ทายเพลงจากเนื้อร้อง', en: 'Guess the Song: Lyrics' },
  description: {
    th: 'ดีเจเห็นชื่อเพลงคนเดียว แล้วพูดเนื้อเพลงแบบห้ามมีทำนอง (บางรอบต้องกระซิบ พูดแบบหุ่นยนต์ หรืออ่านข่าว!) คนอื่นแย่งทาย ยิ่งเร็วยิ่งได้มาก',
    en: 'Only the DJ sees the song title, then SAYS the lyrics — no tune allowed (whisper, robot voice, news anchor…). Everyone races to name it; faster scores more.',
  },
  category: 'music',
  modes: { passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    SONGS_SETTING,
    GENRE_SETTING,
    {
      id: 'rounds',
      label: { th: 'เป็นดีเจคนละกี่เพลง', en: 'Songs per DJ' },
      options: [opt('1', '1 เพลง', '1'), opt('2', '2 เพลง', '2'), opt('3', '3 เพลง', '3')],
      default: '2',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อเพลง', en: 'Time per song' },
      options: [opt('30', '30 วินาที', '30 s'), opt('45', '45 วินาที', '45 s'), opt('60', '60 วินาที', '60 s')],
      default: '45',
    },
  ],
  modifiers: [
    {
      id: 'skip',
      name: { th: 'ข้ามคำ', en: 'Skip it' },
      description: {
        th: 'คำเว้นคำ (เพลงไทยคือวลีเว้นวลี) ถูกขีดฆ่า ดีเจพูดได้แค่คำที่เหลือ',
        en: 'Every other word is crossed out: the DJ may only say the rest.',
      },
    },
    {
      id: 'backwards',
      name: { th: 'พูดถอยหลัง', en: 'Backwards' },
      description: {
        th: 'เนื้อเพลงบนจอดีเจถูกเรียงกลับหลัง ทั้งบรรทัดและคำ',
        en: "The lyrics on the DJ's screen run from the last word to the first.",
      },
    },
    {
      id: 'bleep',
      name: { th: 'คำต้องห้าม', en: 'Bleep' },
      description: {
        th: 'บางคำถูกเซ็นเซอร์เป็น ███ ดีเจต้องพูดว่า "ตื๊ด!" แทน',
        en: 'Some words are censored ███: the DJ says "beep!" instead.',
      },
    },
    {
      id: 'freeze',
      name: { th: 'หยุด!', en: 'Freeze!' },
      description: {
        th: 'กลางรอบจะมีจอฟ้าขึ้นว่า "หยุด!" ดีเจต้องเงียบ 2.5 วิ ทั้งที่เวลายังเดิน',
        en: 'Mid-round a "FREEZE!" screen flashes up: the DJ goes silent for 2.5 s while the clock keeps running.',
      },
    },
  ],
  sessionLengthSec: [180, 900],
  load: () => import('./index'),
};
