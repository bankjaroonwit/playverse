import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const cctvCount: GameManifest = {
  id: 'cctv-count',
  emoji: '🚦',
  name: { th: 'กล้องนับรถ', en: 'Traffic Cam Count' },
  description: {
    th: 'ดูกล้องวงจรปิดแล้วแอบทายว่ารถจะผ่านเส้นเขียวกี่คัน! ห้ามเกิน ใกล้สุดชนะ มีหลายมุมกล้อง ทั้งซอยตึกแถว ถนนใหญ่ เลียบแม่น้ำ และริมหาด กลางวัน กลางคืน ฝนตก รถตำรวจนับ 3 และไรเดอร์แห่มาวินาทีสุดท้าย',
    en: 'Watch a traffic cam and secretly guess how many vehicles cross the green line! Don’t go over: closest wins. Several cameras (shophouse soi, city avenue, riverside, beach road), day, dusk, night and rain; police count triple and riders swarm in the final seconds.',
  },
  category: 'party',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: [opt('3', '3 รอบ', '3'), opt('5', '5 รอบ', '5'), opt('8', '8 รอบ', '8')],
      default: '3',
    },
    {
      id: 'time',
      label: { th: 'เวลานับต่อรอบ', en: 'Counting time' },
      options: [opt('15', '15 วินาที', '15 s'), opt('20', '20 วินาที', '20 s'), opt('30', '30 วินาที', '30 s')],
      default: '15',
    },
    {
      id: 'rule',
      label: { th: 'กติกา', en: 'Rule' },
      options: [
        opt('under', 'ห้ามเกิน (ใกล้สุดโดยไม่เกิน)', "Don't go over"),
        opt('closest', 'ใกล้สุดชนะ', 'Closest wins'),
      ],
      default: 'under',
    },
  ],
  modifiers: [
    {
      id: 'blind',
      name: { th: 'นับเอง', en: 'Count it yourself' },
      description: {
        th: 'ตัวนับถูกซ่อนจนหมดเวลา ต้องนับด้วยตาตัวเอง',
        en: 'The counter is hidden until time is up, so count with your own eyes.',
      },
    },
    {
      id: 'busStop',
      name: { th: 'รถเมล์จอดป้าย', en: 'Bus stop' },
      description: {
        th: 'รถเมล์จอดรับคนหน้ากล้องกลางรอบ รถข้างหลังต่อคิวยาว',
        en: 'A bus stops in front of the camera mid-round and traffic queues behind it.',
      },
    },
    {
      id: 'chaos',
      name: { th: 'ถนนวุ่นวาย', en: 'Rush hour' },
      description: {
        th: 'รถแน่นขึ้น รถตำรวจ (นับ 3) และตุ๊กตุ๊กมาบ่อยขึ้น',
        en: 'Busier roads, with more police cars (count 3) and tuk-tuks.',
      },
    },
  ],
  sessionLengthSec: [90, 600],
  load: () => import('./index'),
};
