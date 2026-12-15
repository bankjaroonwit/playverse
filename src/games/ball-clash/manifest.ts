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
  modifiers: [
    {
      id: 'vortex',
      name: { th: 'หลุมดำกลางสนาม', en: 'Vortex' },
      description: {
        th: 'หลุมดำโผล่มาดูดลูกบอลทั้งสองลูกให้หมุนวนเข้าหา',
        en: 'A vortex opens and drags both balls into a spin.',
      },
    },
    {
      id: 'lightning',
      name: { th: 'พายุฟ้าผ่า', en: 'Lightning storm' },
      description: {
        th: 'วงเตือนสีเหลืองขึ้นก่อน แล้วฟ้าผ่าลงใส่ใครที่ยังอยู่ในวง',
        en: 'Yellow rings warn where lightning strikes next. Get out in time!',
      },
    },
    {
      id: 'ice',
      name: { th: 'พื้นน้ำแข็ง', en: 'Ice rink' },
      description: {
        th: 'สนามกลายเป็นน้ำแข็ง ลูกที่โดนชนไถลไปไกลไม่ยอมช้าลง',
        en: 'The floor freezes: knocked balls skid and keep their speed.',
      },
    },
    {
      id: 'mushroom',
      name: { th: 'เห็ดวิเศษ', en: 'Magic mushroom' },
      description: {
        th: 'เห็ดโผล่กลางสนาม ลูกไหนกลิ้งไปเก็บได้ก่อนได้ฟื้นเลือด วิ่งเร็ว หรืออมตะชั่วครู่',
        en: 'A mushroom pops up: first ball there gets healed, sped up or made invincible.',
      },
    },
  ],
  sessionLengthSec: [60, 600],
  load: () => import('./index'),
};
