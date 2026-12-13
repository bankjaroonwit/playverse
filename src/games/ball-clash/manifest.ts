import type { GameManifest } from '@/core/game/contract';

export const ballClash: GameManifest = {
  id: 'ball-clash',
  emoji: '⚔️',
  name: { th: 'ศึกลูกบอลเด้ง', en: 'Ball Clash' },
  description: {
    th: 'เลือกลูกบอลพลังพิเศษ แล้วปล่อยให้มันเด้งชนกันในสนาม ใครเลือดหมดก่อนแพ้! ตาละ 3 รอบ แพ้รอบเสียหัวใจ คนสุดท้ายที่ยังมีหัวใจชนะ',
    en: 'Pick a ball with a special power and let it bounce and bash in the arena: first to zero HP loses! Three rounds a turn, every lost round costs a heart: the last one with hearts wins.',
  },
  category: 'party',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 2 },
    // 3+ players: new pairs every turn, two at a time share the screen and the rest watch.
    hybrid: { minPlayers: 3, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [60, 600],
  load: () => import('./index'),
};
