import type { GameManifest } from '@/core/game/contract';
import { ATTEMPTS_SETTING } from '../_shared/attemptSetting';

export const logicTrap: GameManifest = {
  id: 'logic-trap',
  emoji: '🧩',
  name: { th: 'โจทย์หลอกสมอง', en: 'Trick Questions' },
  description: {
    th: 'คำสั่งรัว ๆ ให้แตะการ์ดที่ถูกต้อง แต่มีกับดักเพียบ: "ไม่ใช่", คำกับสีหมึกไม่ตรงกัน, ห้ามแตะ และคำใบ้ขี้โกหก! เล่นคนเดียวหรือผลัดกันแข่ง',
    en: 'Rapid-fire rules — tap the right card. Full of traps: NOT, word vs ink, "don\'t tap" and lying hints! Solo or take turns.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาต่อครั้ง', en: 'Time per run' },
      options: ['30', '45', '60'].map((v) => ({ value: v, label: { th: `${v} วินาที`, en: `${v} s` } })),
      default: '45',
    },
    ATTEMPTS_SETTING,
  ],
  modifiers: [
    {
      id: 'fast',
      name: { th: 'รีบ ๆ', en: 'Hurry' },
      description: { th: 'เวลาต่อข้อเหลือ 75%', en: '25% less time per puzzle.' },
    },
    {
      id: 'liars',
      name: { th: 'คำใบ้ขี้โกหก', en: 'Lying hints' },
      description: { th: 'คำใบ้โผล่บ่อยขึ้น และโกหกทุกครั้ง', en: 'More hints — and every one of them lies.' },
    },
    {
      id: 'mirror',
      name: { th: 'กระจกเงา', en: 'Mirror' },
      description: { th: 'คำสั่งกลับซ้ายขวา อ่านยากขึ้น', en: 'The rule card is mirrored.' },
    },
  ],
  sessionLengthSec: [30, 300],
  load: () => import('./index'),
};
