import type { GameManifest } from '@/core/game/contract';
import { GENRE_SETTING, SONGS_SETTING } from '../_shared/songCategories';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const missingPiece: GameManifest = {
  id: 'missing-piece',
  emoji: '🧩',
  name: { th: 'ท่อนที่หายไป', en: 'Missing Piece' },
  description: {
    th: 'เพลงฮิตจริงเล่นอยู่ดี ๆ ก็เงียบหายไปแป๊บนึง แล้วมีเสียงสั้น ๆ 4 ชิ้นให้เลือก ชิ้นไหนเติมรูได้พอดี? ตัวหลอกตัดมาจากเพลงเดียวกัน ต้องฟังจังหวะดี ๆ เล่นคนเดียว ผลัดกัน หรือแย่งกดบนจอเดียว (ต้องต่อเน็ต)',
    en: 'A real hit song plays, then drops out for a moment. Four short clips follow: which one fills the hole? The decoys come from the same song, so listen closely. Solo, pass & play or race on one screen (needs internet).',
  },
  category: 'music',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 6 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
  },
  orientations: ['portrait', 'landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [90, 600],
  settings: [
    SONGS_SETTING,
    GENRE_SETTING,
    {
      id: 'rounds',
      label: { th: 'จำนวนเพลง (ต่อคน)', en: 'Songs (each)' },
      options: [
        opt('5', '5 เพลง', '5 songs'),
        opt('10', '10 เพลง', '10 songs'),
        opt('15', '15 เพลง', '15 songs'),
      ],
      default: '5',
    },
    {
      id: 'difficulty',
      label: { th: 'ความยาก', en: 'Difficulty' },
      options: [
        opt('easy', 'ง่าย (รู 2 วิ)', 'Easy (2 s hole)'),
        opt('normal', 'กลาง (รู 1.5 วิ)', 'Normal (1.5 s hole)'),
        opt('hard', 'ยาก (รู 1.1 วิ ตัวหลอกมาจากท่อนใกล้ ๆ)', 'Hard (1.1 s, decoys from nearby)'),
      ],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'shrink',
      name: { th: 'รูหด', en: 'Shrinking hole' },
      description: {
        th: 'รูสั้นลงทุกเพลง จนเหลือไม่ถึงวินาที ตัวเลือกก็สั้นตามไปด้วย',
        en: 'The hole gets shorter every song, down to under a second, and so do the clips.',
      },
    },
    {
      id: 'wonky',
      name: { th: 'เสียงเพี้ยน', en: 'Wonky speed' },
      description: {
        th: 'ทุกตัวเลือกเล่นเร็วหรือช้ากว่าจริง รวมถึงตัวที่ถูกด้วย ต้องจับทำนองให้ได้',
        en: 'Every clip plays a bit fast or slow, the right one too: follow the tune.',
      },
    },
    {
      id: 'reverse',
      name: { th: 'เล่นถอยหลัง', en: 'Backwards' },
      description: {
        th: 'บางตัวเลือกเล่นย้อนกลับ และตัวที่ถูกก็อาจเป็นหนึ่งในนั้น',
        en: 'Some clips play backwards, and the right one might be one of them.',
      },
    },
    {
      id: 'noise',
      name: { th: 'สัญญาณรบกวน', en: 'Static' },
      description: {
        th: 'มีเสียงซ่าแทรกกลางเพลงก่อนถึงรู ฟังยากขึ้น',
        en: 'Bursts of radio static cut into the song before the hole.',
      },
    },
  ],
  load: () => import('./index'),
};
