import type { GameManifest } from '@/core/game/contract';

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
    {
      id: 'songs',
      label: { th: 'เพลง', en: 'Songs' },
      options: [
        opt('th', 'เพลงไทย', 'Thai'),
        opt('intl', 'เพลงสากล', 'International'),
        opt('mix', 'ผสม', 'Mixed'),
      ],
      default: 'mix',
    },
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
  sessionLengthSec: [180, 900],
  load: () => import('./index'),
};
