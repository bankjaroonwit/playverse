import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const chess: GameManifest = {
  id: 'chess',
  emoji: '♟️',
  name: { th: 'หมากรุกสากล', en: 'Chess' },
  description: {
    th: 'หมากรุกสากลกติกาครบ: เข้าป้อม กินผ่าน เลื่อนขั้นเบี้ย รุกจน อับ และเสมอแบบต่าง ๆ เล่นกับเพื่อนบนเครื่องเดียว หรือสู้บอท 3 ระดับ มีโหมดพิเศษ ราชายึดเนินกลาง และรุกครบ 3 ครั้งชนะ',
    en: 'Full-rules chess: castling, en passant, promotion, checkmate, stalemate and every draw rule. Play a friend on one phone or a bot at three levels, plus King of the Hill and Three-check variants.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 2 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนเกม (สลับกันถือขาว)', en: 'Games (take turns playing White)' },
      options: [opt('1', '1 เกม', '1'), opt('3', '3 เกม', '3')],
      default: '1',
    },
    {
      id: 'level',
      label: { th: 'ความเก่งของบอท (เล่นคนเดียว)', en: 'Bot skill (solo)' },
      options: [opt('easy', 'ง่าย', 'Easy'), opt('normal', 'ปานกลาง', 'Normal'), opt('hard', 'เก่ง', 'Hard')],
      default: 'normal',
    },
  ],
  modifiers: [
    {
      id: 'hill',
      name: { th: 'ราชายึดเนิน', en: 'King of the Hill' },
      description: {
        th: 'พาราชาไปยืน 4 ช่องกลางกระดาน (กรอบเขียว) ชนะทันที',
        en: 'Walk your king onto one of the four centre squares (green) to win at once.',
      },
    },
    {
      id: 'threeCheck',
      name: { th: 'รุก 3 ครั้งชนะ', en: 'Three-check' },
      description: {
        th: 'รุกฝ่ายตรงข้ามครบ 3 ครั้งก่อนชนะ',
        en: 'The first to give check three times wins.',
      },
    },
    {
      id: 'noHints',
      name: { th: 'ไม่ช่วยชี้', en: 'No hints' },
      description: {
        th: 'ไม่แสดงจุดว่าหมากเดินไปช่องไหนได้',
        en: 'No dots showing where a piece can move.',
      },
    },
  ],
  sessionLengthSec: [300, 2400],
  load: () => import('./index'),
};
