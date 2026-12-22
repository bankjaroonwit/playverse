import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const mysteryAuction: GameManifest = {
  id: 'mystery-auction',
  emoji: '📦',
  name: { th: 'ประมูลกล่องปริศนา', en: 'Mystery Box Auction' },
  description: {
    th: 'แอบดูของในกล่องได้คนละชิ้น แล้วคุยโม้หรือโกหกกันให้เต็มที่ ราคาจะไหลลงเรื่อย ๆ ใครกดก่อนได้กล่องไป ข้างในอาจเป็นเพชรหรือระเบิด ถ้าคนซื้อขาดทุน คนอื่นได้เงิน!',
    en: 'Everyone secretly sees one item in the box, then talks it up or lies about it. The price keeps falling and the first tap buys. Diamonds or a bomb? If the buyer loses money, everyone else gets paid!',
  },
  category: 'party',
  modes: { hybrid: { minPlayers: 3, maxPlayers: 6 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  settings: [
    {
      id: 'boxes',
      label: { th: 'จำนวนกล่อง', en: 'Boxes' },
      options: [opt('3', '3 กล่อง', '3'), opt('5', '5 กล่อง', '5'), opt('8', '8 กล่อง', '8')],
      default: '5',
    },
    {
      id: 'talk',
      label: { th: 'เวลาคุย', en: 'Talking time' },
      options: [opt('20', '20 วินาที', '20 s'), opt('40', '40 วินาที', '40 s'), opt('60', '60 วินาที', '60 s')],
      default: '40',
    },
  ],
  modifiers: [
    {
      id: 'swap',
      name: { th: 'มือดีสลับของ', en: 'Sticky fingers' },
      description: {
        th: 'หลังทุกคนดูแล้ว ของ 1 ชิ้นถูกสลับเป็นอย่างอื่น ไม่มีใครรู้ว่าชิ้นไหน',
        en: 'After everyone has looked, one item is swapped for another. Nobody knows which.',
      },
    },
    {
      id: 'blind',
      name: { th: 'คนถูกปิดตา', en: 'Blindfold' },
      description: {
        th: 'ทุกกล่องจะมี 1 คนมองไม่เห็นอะไรเลย แต่คนอื่นไม่รู้ว่าใคร',
        en: 'Each box, one player sees nothing at all, and nobody else knows who.',
      },
    },
    {
      id: 'wild',
      name: { th: 'ราคาวูบ', en: 'Wild price' },
      description: {
        th: 'ราคาหยุดนิ่งบ้าง ดิ่งวูบบ้าง กะจังหวะยาก',
        en: 'The price stalls, then plunges. Good luck timing it.',
      },
    },
    {
      id: 'gold',
      name: { th: 'กล่องทอง', en: 'Golden box' },
      description: {
        th: 'บางกล่องมูลค่า ×2 ทั้งกำไรและขาดทุน',
        en: 'Some boxes count double, for better or worse.',
      },
    },
  ],
  sessionLengthSec: [240, 900],
  load: () => import('./index'),
};
