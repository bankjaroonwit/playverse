import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const bluffIt: GameManifest = {
  id: 'bluff-it',
  emoji: '🤥',
  name: { th: 'จับโกหก', en: 'Spot the Liar' },
  description: {
    th: 'ผลัดกันเล่าเรื่องตามหัวข้อ คนเล่าได้การ์ดลับให้พูดจริงหรือโกหก คนอื่นโหวตลับ หลอกได้มากได้แต้มมาก!',
    en: 'Take turns telling stories. A secret card says truth or lie; everyone else votes in secret. Fool them to score!',
  },
  category: 'party',
  modes: { hybrid: { minPlayers: 3, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  settings: [
    {
      id: 'time',
      label: { th: 'เวลาเล่าเรื่อง', en: 'Story time' },
      options: [opt('30', '30 วินาที', '30 s'), opt('45', '45 วินาที', '45 s'), opt('60', '60 วินาที', '60 s')],
      default: '45',
    },
    {
      id: 'rounds',
      label: { th: 'เล่าคนละกี่ครั้ง', en: 'Stories each' },
      options: [opt('1', '1 ครั้ง', '1'), opt('2', '2 ครั้ง', '2')],
      default: '1',
    },
  ],
  modifiers: [
    {
      id: 'questions',
      name: { th: 'ช่วงซักถาม', en: 'Question time' },
      description: {
        th: 'หลังเล่าจบ ทุกคนซักคนเล่าได้ 25 วินาที',
        en: '25 seconds to grill the teller after each story.',
      },
    },
    {
      id: 'bet',
      name: { th: 'เดิมพันความมั่นใจ', en: 'Confidence bet' },
      description: { th: 'โหวตแบบมั่นใจ ถูก +200 ผิด −50', en: 'Vote "sure": right +200, wrong −50.' },
    },
    {
      id: 'liarHeavy',
      name: { th: 'เมืองคนโกหก', en: 'Liar town' },
      description: { th: 'การ์ดโกหกออกบ่อยขึ้น (70%)', en: 'Lie cards come up more often (70%).' },
    },
  ],
  sessionLengthSec: [180, 900],
  load: () => import('./index'),
};
