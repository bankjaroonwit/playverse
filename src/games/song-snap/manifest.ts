import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const songSnap: GameManifest = {
  id: 'song-snap',
  emoji: '🎧',
  name: { th: 'ทายเพลงจากเสียง', en: 'Guess the Song: Audio' },
  description: {
    th: 'กดพร้อมแล้วเพลงฮิตจะเล่นแค่ 2 วินาที ใครรู้ก่อนแย่งตอบ แล้วแตะชื่อให้แต้ม ฟังเพิ่มได้แต่แต้มลดลง เพลงไทยและสากลฮิตตั้งแต่ยุค 80 ถึงปัจจุบัน (ต้องต่อเน็ต)',
    en: 'Tap Ready and 2 seconds of a hit song play — first to shout the title scores. Hear more for fewer points. Thai and international hits from the 80s to today (needs internet).',
  },
  category: 'music',
  modes: { solo: { minPlayers: 1, maxPlayers: 1 }, passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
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
      id: 'count',
      label: { th: 'จำนวนเพลง', en: 'Number of songs' },
      options: [opt('10', '10 เพลง', '10'), opt('15', '15 เพลง', '15'), opt('20', '20 เพลง', '20')],
      default: '10',
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
