import type { GameManifest } from '@/core/game/contract';
import { GENRE_SETTING, SONGS_SETTING } from '../_shared/songCategories';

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
    SONGS_SETTING,
    GENRE_SETTING,
    {
      id: 'count',
      label: { th: 'จำนวนเพลง', en: 'Number of songs' },
      options: [opt('10', '10 เพลง', '10'), opt('15', '15 เพลง', '15'), opt('20', '20 เพลง', '20')],
      default: '10',
    },
  ],
  modifiers: [
    {
      id: 'wonky',
      name: { th: 'เสียงเพี้ยน', en: 'Wonky speed' },
      description: {
        th: 'ทุกเพลงเล่นเร็วแบบเสียงชิปมังก์ หรือช้าแบบเสียงยาน (เฉลยเป็นเพลงจริง)',
        en: 'Every song plays sped up like a chipmunk or slowed right down (the reveal is the real song).',
      },
    },
    {
      id: 'reverse',
      name: { th: 'เล่นถอยหลัง', en: 'Backwards' },
      description: {
        th: 'บางเพลงเล่นย้อนกลับ ฟังทำนองกลับหัวให้ออก',
        en: 'Some songs play backwards: work out the tune in reverse.',
      },
    },
    {
      id: 'muffle',
      name: { th: 'ข้างห้องเปิดเพลง', en: 'Through the wall' },
      description: {
        th: 'เสียงอู้อี้เหมือนได้ยินผ่านกำแพง เหลือแต่เบสกับจังหวะ',
        en: 'Muffled as if from next door: just the bass and the beat.',
      },
    },
    {
      id: 'tiny',
      name: { th: 'แวบเดียว', en: 'Blink' },
      description: {
        th: 'ฟังแค่ 1 วิ (4 แต้ม) ฟังเพิ่มได้ 3 วิ และ 6 วิ',
        en: 'Only 1 second (4 points); more is 3 s, then 6 s.',
      },
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
