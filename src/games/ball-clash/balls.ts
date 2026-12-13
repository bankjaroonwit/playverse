/**
 * The ball roster. Stats are in arena units (the arena is 100 × 150) and per second.
 * Abilities themselves live in sim.ts and the artwork in art.ts; this file is the
 * data and the text players read.
 */
export type BallId =
  | 'chili'
  | 'dagger'
  | 'rocket'
  | 'coconut'
  | 'turtle'
  | 'brick'
  | 'math'
  | 'mirror'
  | 'blackhole'
  | 'hook'
  | 'crossbow'
  | 'bubble'
  | 'mosquito'
  | 'mushroom'
  | 'ice'
  | 'gacha'
  | 'cat'
  | 'egg';

export type Role = 'attack' | 'tank' | 'magic' | 'ranged' | 'trick' | 'luck';

export const ROLES: Record<Role, { th: string; en: string; color: string }> = {
  attack: { th: 'สายบุก', en: 'Attack', color: '#ff5470' },
  tank: { th: 'สายถึก', en: 'Tank', color: '#2a9d55' },
  magic: { th: 'สายเวท', en: 'Magic', color: '#7c5cff' },
  ranged: { th: 'สายยิงไกล', en: 'Ranged', color: '#f08c00' },
  trick: { th: 'สายป่วน', en: 'Trickster', color: '#0ea5b7' },
  luck: { th: 'สายดวง', en: 'Luck', color: '#e8a400' },
};

export interface BallDef {
  id: BallId;
  emoji: string;
  /** Main colour of the ball. */
  color: string;
  role: Role;
  name: { th: string; en: string };
  ability: { th: string; en: string };
  hp: number;
  radius: number;
  mass: number;
  /** Cruising speed. */
  speed: number;
  /** Damage of an ordinary bump. */
  contact: number;
}

const B = (
  id: BallId,
  emoji: string,
  color: string,
  role: Role,
  name: [string, string],
  ability: [string, string],
  stats: { hp: number; radius: number; mass: number; speed: number; contact: number },
): BallDef => ({
  id,
  emoji,
  color,
  role,
  name: { th: name[0], en: name[1] },
  ability: { th: ability[0], en: ability[1] },
  ...stats,
});

export const BALLS: Record<BallId, BallDef> = {
  chili: B(
    'chili',
    '🌶️',
    '#e63946',
    'attack',
    ['ลูกพริกขี้หนู', 'Chili Ball'],
    [
      'ยิ่งชนยิ่งร้อน ชนครั้งต่อไปแรงขึ้น ครบ 5 ครั้งระเบิดเผ็ด ทะลุเปลือกได้',
      'Every hit heats it up and hits harder. The 5th hit explodes, straight through shells.',
    ],
    { hp: 100, radius: 9, mass: 1, speed: 52, contact: 5 },
  ),
  dagger: B(
    'dagger',
    '🗡️',
    '#8d99ae',
    'attack',
    ['ลูกมีดพก', 'Dagger Ball'],
    [
      'ใบมีด 3 เล่มหมุนรอบตัว เฉี่ยวโดนก็บาด ชนกำแพงแล้วใบมีดหมุนเร็วขึ้น',
      'Three blades spin around it and cut on contact. Hitting walls spins them faster.',
    ],
    { hp: 95, radius: 8.5, mass: 0.9, speed: 52, contact: 4 },
  ),
  rocket: B(
    'rocket',
    '🚀',
    '#7c5cff',
    'attack',
    ['ลูกจรวด', 'Rocket Ball'],
    [
      'ทุก 3.5 วินาทีพุ่งใส่ศัตรูแรง 15 แต่ถ้าพลาดไปชนกำแพงจะมึน',
      'Every 3.5 s dashes at the enemy for 15, but crashing into a wall stuns it.',
    ],
    { hp: 95, radius: 9, mass: 1, speed: 48, contact: 4 },
  ),
  coconut: B(
    'coconut',
    '🥥',
    '#8d5a3b',
    'tank',
    ['ลูกมะพร้าว', 'Coconut Ball'],
    [
      'เปลือกแข็งรับดาเมจไว้ครึ่งหนึ่ง เปลือกแตกแล้วได้น้ำมะพร้าวฟื้นเลือด 25',
      'Its shell soaks half the damage. When it cracks, coconut water heals 25.',
    ],
    { hp: 105, radius: 10, mass: 1.3, speed: 44, contact: 5.5 },
  ),
  turtle: B(
    'turtle',
    '🐢',
    '#2a9d55',
    'tank',
    ['ลูกเต่า', 'Turtle Ball'],
    [
      'ทุก 5 วินาทีหดเข้ากระดอง 2 วินาที ไม่เจ็บเลย แล้วปล่อยแรงกระแทกคืนเท่าที่โดน',
      'Every 5 s hides in its shell for 2 s, then blasts back the damage it blocked.',
    ],
    { hp: 125, radius: 10, mass: 1.6, speed: 40, contact: 5 },
  ),
  brick: B(
    'brick',
    '🧱',
    '#b5532c',
    'tank',
    ['ลูกก้อนอิฐ', 'Brick Ball'],
    [
      'หนักและช้า ชนแล้วศัตรูกระเด็นแรง ถ้าไปชนกำแพงโดนเพิ่มอีก 6',
      'Heavy and slow. Its hits send enemies flying, and a wall slam adds 6.',
    ],
    { hp: 105, radius: 10.5, mass: 2.4, speed: 34, contact: 6 },
  ),
  math: B(
    'math',
    '🧮',
    '#1d6fe0',
    'magic',
    ['ลูกเลขไทย', 'Math Ball'],
    [
      'ชนทีไรสุ่มโจทย์เลข แล้วตีแรงตามคำตอบ (เกิน 20 ใช้หลักหน่วย) ได้ 0 ก็วืด',
      'Every hit rolls a sum and hits as hard as the answer (over 20: last digit; 0 misses).',
    ],
    { hp: 100, radius: 9, mass: 1, speed: 50, contact: 0 },
  ),
  mirror: B(
    'mirror',
    '🪞',
    '#b8c4d6',
    'magic',
    ['ลูกกระจก', 'Mirror Ball'],
    [
      'ทุก 4 วินาทีสร้างร่างโคลนพุ่งไปหาศัตรู โดนโคลนเจ็บ 7 แล้วโคลนแตก',
      'Every 4 s sends a mirror clone at the enemy. A clone hits for 7, then shatters.',
    ],
    { hp: 95, radius: 9, mass: 1, speed: 50, contact: 4 },
  ),
  blackhole: B(
    'blackhole',
    '🌀',
    '#3a1c71',
    'magic',
    ['ลูกหลุมดำ', 'Black Hole Ball'],
    [
      'ดูดศัตรูเข้าหาตัวตลอดเวลา ยิ่งอยู่ใกล้ยิ่งเสียเลือดต่อเนื่อง',
      'Always pulls the enemy in. The closer they get, the more HP they drain.',
    ],
    { hp: 100, radius: 9, mass: 1.2, speed: 40, contact: 4 },
  ),
  hook: B(
    'hook',
    '🎣',
    '#f4a261',
    'ranged',
    ['ลูกเบ็ดตกปลา', 'Fishing Hook Ball'],
    [
      'ทุก 3.5 วินาทีเหวี่ยงเบ็ดเกี่ยวศัตรูแล้วกระชาก ถ้าศัตรูกระเด็นไปชนกำแพงโดนเพิ่ม',
      'Every 3.5 s hooks the enemy and yanks it. Slamming into a wall hurts extra.',
    ],
    { hp: 100, radius: 9, mass: 1, speed: 46, contact: 4 },
  ),
  crossbow: B(
    'crossbow',
    '🏹',
    '#a0522d',
    'ranged',
    ['ลูกหน้าไม้', 'Crossbow Ball'],
    [
      'ยิงลูกศรใส่ศัตรูทุก 2.4 วินาที ลูกศรเด้งกำแพงได้ 1 ครั้ง',
      'Shoots a bolt at the enemy every 2.4 s. Bolts can bounce off one wall.',
    ],
    { hp: 90, radius: 9, mass: 1, speed: 46, contact: 3 },
  ),
  bubble: B(
    'bubble',
    '🫧',
    '#7fd8f5',
    'ranged',
    ['ลูกฟองสบู่', 'Bubble Ball'],
    [
      'ปล่อยฟองลอยไล่ศัตรู ใครโดนติดอยู่ในฟอง 0.8 วินาที ขยับไม่ได้และตีไม่ได้',
      'Blows bubbles that drift after the enemy. A popped bubble traps it for 0.8 s.',
    ],
    { hp: 100, radius: 9, mass: 0.9, speed: 46, contact: 5 },
  ),
  mosquito: B(
    'mosquito',
    '🦟',
    '#4a4e69',
    'trick',
    ['ลูกยุงลาย', 'Mosquito Ball'],
    ['ตัวเล็ก เร็ว ดูดเลือด ตีได้เท่าไรได้เลือดคืน 40%', 'Small and fast. Drinks back 40% of the damage it deals.'],
    { hp: 100, radius: 8, mass: 0.7, speed: 62, contact: 7 },
  ),
  mushroom: B(
    'mushroom',
    '🍄',
    '#d62839',
    'trick',
    ['ลูกเห็ดพิษ', 'Toadstool Ball'],
    [
      'ทิ้งสปอร์พิษไว้ตามทาง ศัตรูกลิ้งผ่านติดพิษเสียเลือดเรื่อย ๆ',
      'Leaves poison spores where it rolls. Enemies passing through keep losing HP.',
    ],
    { hp: 100, radius: 9, mass: 1, speed: 48, contact: 4 },
  ),
  ice: B(
    'ice',
    '🧊',
    '#5ec8f2',
    'trick',
    ['ลูกน้ำแข็งไส', 'Shaved Ice Ball'],
    [
      'ชนแล้วศัตรูช้าลง โดนครบ 2 ครั้งแข็งทั้งลูก 1.8 วินาที ตอนแข็งโดนแรงสองเท่า',
      'Hits slow the enemy. Two hits freeze it solid for 1.8 s, and frozen enemies take double.',
    ],
    { hp: 110, radius: 9, mass: 1, speed: 48, contact: 8 },
  ),
  gacha: B(
    'gacha',
    '🎰',
    '#ff6fa5',
    'luck',
    ['ลูกตู้กาชา', 'Gacha Ball'],
    [
      'ทุก 4 วินาทีหมุนกาชาได้ท่าสุ่ม: พุ่งชน ฟื้นเลือด แช่แข็ง ยิงศร หรือระเบิด',
      'Every 4 s spins for a random move: dash, heal, freeze, bolt or blast.',
    ],
    { hp: 100, radius: 9, mass: 1, speed: 48, contact: 5 },
  ),
  cat: B(
    'cat',
    '🐱',
    '#f4a259',
    'luck',
    ['ลูกแมวเก้าชีวิต', 'Nine Lives Ball'],
    [
      'เลือดน้อย แต่ตายแล้วฟื้นได้ 2 ครั้ง ฟื้นแต่ละครั้งเลือดเต็มน้อยลงครึ่งหนึ่ง',
      'Low HP, but comes back twice. Each life has half the HP of the last.',
    ],
    { hp: 80, radius: 8.5, mass: 0.9, speed: 54, contact: 6 },
  ),
  egg: B(
    'egg',
    '🥚',
    '#f3e9d2',
    'luck',
    ['ลูกไข่ไดโน', 'Dino Egg Ball'],
    [
      'เริ่มต้นเปราะ ถ้ารอดครบ 8 วินาทีจะฟักเป็นไดโนเสาร์ ตัวใหญ่ ฟื้นเลือด 40 และตีแรงมาก',
      'Starts fragile. Survive 8 s and it hatches into a dinosaur: bigger, +40 HP, hits hard.',
    ],
    { hp: 85, radius: 8.5, mass: 0.9, speed: 44, contact: 3 },
  ),
};

export const BALL_IDS = Object.keys(BALLS) as BallId[];
