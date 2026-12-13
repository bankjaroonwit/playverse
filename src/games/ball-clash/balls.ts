/**
 * The ball roster. Stats are in arena units (the arena is 100 × 150) and per second.
 * Every ordinary bump deals exactly 1 damage, so HP is counted in bumps.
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
  | 'egg'
  | 'magnet'
  | 'lightning'
  | 'slime'
  | 'bomb'
  | 'ghost'
  | 'boomerang'
  | 'bee'
  | 'durian'
  | 'laser'
  | 'tornado'
  | 'bowling'
  | 'yinyang'
  | 'clock'
  | 'meteor'
  | 'basketball'
  | 'puffer'
  | 'mask'
  | 'magician'
  | 'shark'
  | 'raccoon'
  | 'bell'
  | 'drum'
  | 'sprout'
  | 'balloon'
  | 'seer'
  | 'samurai'
  | 'rubber'
  | 'wave'
  | 'barrier';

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
}

const B = (
  id: BallId,
  emoji: string,
  color: string,
  role: Role,
  name: [string, string],
  ability: [string, string],
  stats: { hp: number; radius: number; mass: number; speed: number },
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
    { hp: 10.5, radius: 9, mass: 1, speed: 52 },
  ),
  dagger: B(
    'dagger',
    '🗡️',
    '#8d99ae',
    'attack',
    ['ลูกมีดพก', 'Dagger Ball'],
    [
      'ใบมีดยาว 3 เล่มหมุนรอบตัว ยื่นไกลเกือบ 3 เท่าของตัว โดนตรงไหนของใบก็บาด ชนกำแพงแล้วหมุนเร็วขึ้น',
      'Three long blades spin around it, reaching nearly three times its size, and cut wherever they touch. Hitting walls spins them faster.',
    ],
    { hp: 9.5, radius: 8.5, mass: 0.9, speed: 52 },
  ),
  rocket: B(
    'rocket',
    '🚀',
    '#7c5cff',
    'attack',
    ['ลูกจรวด', 'Rocket Ball'],
    [
      'ทุก 3.5 วินาทีพุ่งใส่ศัตรูแรง 3 แต่ถ้าพลาดไปชนกำแพงจะมึน',
      'Every 3.5 s dashes at the enemy for 3, but crashing into a wall stuns it.',
    ],
    { hp: 9.5, radius: 9, mass: 1, speed: 48 },
  ),
  coconut: B(
    'coconut',
    '🥥',
    '#8d5a3b',
    'tank',
    ['ลูกมะพร้าว', 'Coconut Ball'],
    [
      'เปลือกแข็งรับดาเมจไว้ครึ่งหนึ่ง เปลือกแตกแล้วได้น้ำมะพร้าวฟื้นเลือด 3',
      'Its shell soaks half the damage. When it cracks, coconut water heals 3.',
    ],
    { hp: 12.5, radius: 10, mass: 1.3, speed: 44 },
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
    { hp: 13, radius: 10, mass: 1.6, speed: 40 },
  ),
  brick: B(
    'brick',
    '🧱',
    '#b5532c',
    'tank',
    ['ลูกก้อนอิฐ', 'Brick Ball'],
    [
      'หนักและช้า ชนแล้วศัตรูกระเด็นแรง ถ้าไปชนกำแพงโดนเพิ่มอีก 1',
      'Heavy and slow. Its hits send enemies flying, and a wall slam adds 1.',
    ],
    { hp: 13.5, radius: 10.5, mass: 2.4, speed: 34 },
  ),
  math: B(
    'math',
    '🧮',
    '#1d6fe0',
    'magic',
    ['ลูกเลขไทย', 'Math Ball'],
    [
      'ชนทีไรสุ่มโจทย์เลข แล้วตีแรงตามคำตอบ (คำตอบ 10 = แรง 3 · เกิน 20 ใช้หลักหน่วย) ได้ 0 ก็วืด',
      'Every hit rolls a sum and hits as hard as the answer (an answer of 10 hits for 3; over 20: last digit; 0 misses).',
    ],
    { hp: 10.5, radius: 9, mass: 1, speed: 50 },
  ),
  mirror: B(
    'mirror',
    '🪞',
    '#b8c4d6',
    'magic',
    ['ลูกกระจก', 'Mirror Ball'],
    [
      'ทุก 4 วินาทีสร้างร่างโคลนพุ่งไปหาศัตรู โดนโคลนเจ็บ 1.5 แล้วโคลนแตก',
      'Every 4 s sends a mirror clone at the enemy. A clone hits for 1.5, then shatters.',
    ],
    { hp: 9, radius: 9, mass: 1, speed: 50 },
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
    { hp: 10, radius: 9, mass: 1.2, speed: 40 },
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
    { hp: 10.5, radius: 9, mass: 1, speed: 46 },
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
    { hp: 9, radius: 9, mass: 1, speed: 46 },
  ),
  bubble: B(
    'bubble',
    '🫧',
    '#7fd8f5',
    'ranged',
    ['ลูกฟองสบู่', 'Bubble Ball'],
    [
      'ปล่อยฟองลอยไล่ศัตรู ใครโดนติดอยู่ในฟอง 1 วินาที ขยับไม่ได้และตีไม่ได้',
      'Blows bubbles that drift after the enemy. A popped bubble traps it for 1 s.',
    ],
    { hp: 12, radius: 9, mass: 0.9, speed: 46 },
  ),
  mosquito: B(
    'mosquito',
    '🦟',
    '#4a4e69',
    'trick',
    ['ลูกยุงลาย', 'Mosquito Ball'],
    ['ตัวเล็ก เร็ว ดูดเลือด ตีได้เท่าไรได้เลือดคืน 35%', 'Small and fast. Drinks back 35% of the damage it deals.'],
    { hp: 17, radius: 8, mass: 0.7, speed: 62 },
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
    { hp: 10, radius: 9, mass: 1, speed: 48 },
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
    { hp: 17.5, radius: 9, mass: 1, speed: 48 },
  ),
  gacha: B(
    'gacha',
    '🎰',
    '#ff6fa5',
    'luck',
    ['ลูกตู้กาชา', 'Gacha Ball'],
    [
      'ทุก 3.6 วินาทีหมุนกาชาได้ท่าสุ่ม: พุ่งชน ฟื้นเลือด แช่แข็ง ยิงศร หรือระเบิด',
      'Every 3.6 s spins for a random move: dash, heal, freeze, bolt or blast.',
    ],
    { hp: 10.5, radius: 9, mass: 1, speed: 48 },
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
    { hp: 10, radius: 8.5, mass: 0.9, speed: 54 },
  ),
  egg: B(
    'egg',
    '🥚',
    '#f3e9d2',
    'luck',
    ['ลูกไข่ไดโน', 'Dino Egg Ball'],
    [
      'เริ่มต้นเปราะ ถ้ารอดครบ 8 วินาทีจะฟักเป็นไดโนเสาร์ ตัวใหญ่ เลือด +5 และชนแรงเกือบสองเท่า',
      'Starts fragile. Survive 8 s and it hatches into a dinosaur: bigger, +5 HP, bumps nearly twice as hard.',
    ],
    { hp: 8, radius: 8.5, mass: 0.9, speed: 44 },
  ),
  magnet: B(
    'magnet',
    '🧲',
    '#e63946',
    'magic',
    ['ลูกแม่เหล็ก', 'Magnet Ball'],
    [
      'สลับขั้วทุก 4 วินาที ขั้วดูดลากศัตรูเข้าหา ขั้วผลักดันศัตรูไปชนกำแพงโดนเพิ่ม 1.5',
      'Flips poles every 4 s: pull drags the enemy in, push shoves it into the walls for 1.5 more.',
    ],
    { hp: 16.5, radius: 9, mass: 1.2, speed: 46 },
  ),
  lightning: B(
    'lightning',
    '⚡',
    '#1e40af',
    'ranged',
    ['ลูกสายฟ้า', 'Thunder Ball'],
    [
      'ทุก 3.5 วินาทีฟาดสายฟ้าใส่ศัตรูที่อยู่ใกล้ แรง 1 และช็อตชะงักไปครู่หนึ่ง',
      'Every 3.5 s strikes a nearby enemy with lightning for 1 and stuns it briefly.',
    ],
    { hp: 10, radius: 9, mass: 1, speed: 50 },
  ),
  slime: B(
    'slime',
    '🟢',
    '#4ade80',
    'tank',
    ['ลูกสไลม์', 'Slime Ball'],
    [
      'ตัวหนึบ ดาเมจที่โดนลดลง 30% และเลือดค่อย ๆ ฟื้นเองตลอดเวลา',
      'Squishy: takes 30% less damage and slowly regrows HP the whole time.',
    ],
    { hp: 11, radius: 9.5, mass: 1.1, speed: 42 },
  ),
  bomb: B(
    'bomb',
    '💣',
    '#2b2d42',
    'attack',
    ['ลูกระเบิด', 'Bomb Ball'],
    [
      'ชนวนไหม้ครบทุก 5 วินาทีระเบิดตูม ศัตรูที่อยู่ใกล้โดน 3.5 ตัวเองเจ็บนิดหน่อย',
      'Every 5 s the fuse burns down and it blows up: 3.5 to a nearby enemy, a little to itself.',
    ],
    { hp: 10.5, radius: 9, mass: 1.1, speed: 48 },
  ),
  ghost: B(
    'ghost',
    '👻',
    '#e9e7ff',
    'trick',
    ['ลูกผี', 'Ghost Ball'],
    [
      'ทุก 4 วินาทีกลายเป็นวิญญาณ 1.5 วินาที ทะลุทุกอย่างและไม่เจ็บ แล้วชนครั้งต่อไปแรงสองเท่า',
      'Every 4 s turns into a spirit for 1.5 s: passes through everything, then its next hit is doubled.',
    ],
    { hp: 12.5, radius: 9, mass: 0.9, speed: 52 },
  ),
  boomerang: B(
    'boomerang',
    '🪃',
    '#f59e0b',
    'ranged',
    ['ลูกบูมเมอแรง', 'Boomerang Ball'],
    [
      'ทุก 3 วินาทีขว้างบูมเมอแรง โดนได้ทั้งขาไปและขากลับ ครั้งละ 1',
      'Every 3 s throws a boomerang that can hit on the way out and on the way back, 1 each.',
    ],
    { hp: 9, radius: 9, mass: 1, speed: 48 },
  ),
  bee: B(
    'bee',
    '🐝',
    '#facc15',
    'trick',
    ['ลูกผึ้ง', 'Bee Ball'],
    [
      'ตัวเล็ก เร็ว ต่อยแล้วศัตรูติดพิษเสียเลือดต่อเนื่อง 3 วินาที',
      'Small and quick. Its sting poisons the enemy for 3 s of steady damage.',
    ],
    { hp: 10.5, radius: 8, mass: 0.8, speed: 58 },
  ),
  durian: B(
    'durian',
    '🌵',
    '#a3b13a',
    'tank',
    ['ลูกทุเรียน', 'Durian Ball'],
    [
      'หนามยาวรอบตัว ศัตรูแค่เฉียดเข้ามาในระยะหนามก็โดนทิ่ม 0.7 ไม่ต้องชนตรง ๆ',
      'Covered in long spikes: an enemy that merely comes within their reach gets pricked for 0.7, no bump needed.',
    ],
    { hp: 11.5, radius: 9.5, mass: 1.3, speed: 40 },
  ),
  laser: B(
    'laser',
    '🔦',
    '#dc2626',
    'ranged',
    ['ลูกเลเซอร์', 'Laser Ball'],
    [
      'ทุก 4 วินาทียิงลำแสงเลเซอร์ 0.8 วินาที ลำแสงหมุนตามศัตรู โดนตรงไหนไหม้ตรงนั้น',
      'Every 4 s fires a laser beam for 0.8 s that swings after the enemy and burns while it touches.',
    ],
    { hp: 9.5, radius: 9, mass: 1, speed: 46 },
  ),
  tornado: B(
    'tornado',
    '🌪️',
    '#94a3b8',
    'attack',
    ['ลูกทอร์นาโด', 'Tornado Ball'],
    [
      'ทุก 3.5 วินาทีหมุนติ้ว 1.6 วินาที วิ่งเร็วขึ้นมาก ชนแรงขึ้น และเหวี่ยงศัตรูกระเด็นไปทางมั่ว ๆ',
      'Every 3.5 s spins up for 1.6 s: much faster, hits harder, and flings the enemy any which way.',
    ],
    { hp: 13.5, radius: 9, mass: 1, speed: 48 },
  ),
  bowling: B(
    'bowling',
    '🎳',
    '#3730a3',
    'tank',
    ['ลูกโบว์ลิ่ง', 'Bowling Ball'],
    [
      'หนักมาก ชนแรงตามความเร็วตอนชน ยิ่งวิ่งเร็วยิ่งแรง แตะดันลูกช่วยเร่งได้',
      'Very heavy, and hits as hard as it is rolling. Push it with cheers to make it hit harder.',
    ],
    { hp: 19.5, radius: 10, mass: 2.1, speed: 42 },
  ),
  yinyang: B(
    'yinyang',
    '☯️',
    '#e5e7eb',
    'magic',
    ['ลูกหยินหยาง', 'Yin-Yang Ball'],
    [
      'สมดุล: เลือดเกินครึ่งโดนเบาลง 20% พอเลือดต่ำกว่าครึ่งตีแรงขึ้น 40%',
      'Balance: above half HP it takes 20% less, below half it hits 40% harder.',
    ],
    { hp: 16, radius: 9, mass: 1, speed: 48 },
  ),
  clock: B(
    'clock',
    '⏰',
    '#fbbf24',
    'magic',
    ['ลูกนาฬิกา', 'Clock Ball'],
    [
      'ทุก 6 วินาทีย้อนเวลา เลือดกลับไปเท่ากับเมื่อ 3 วินาทีก่อน (ได้คืนสูงสุด 2.5)',
      'Every 6 s rewinds time: HP goes back to what it was 3 s ago (up to 2.5 back).',
    ],
    { hp: 10.5, radius: 9, mass: 1, speed: 48 },
  ),
  meteor: B(
    'meteor',
    '☄️',
    '#1e1b4b',
    'ranged',
    ['ลูกดาวตก', 'Meteor Ball'],
    [
      'ทุก 4 วินาทีเรียกดาวตกลงตรงที่ศัตรูกำลังจะไป 1 วินาทีต่อมาตูม 3.5 ถ้าหลบทันก็รอด',
      'Every 4 s calls a meteor where the enemy is heading. A second later it lands for 3.5, if it is still there.',
    ],
    { hp: 10, radius: 9, mass: 1, speed: 46 },
  ),
  basketball: B(
    'basketball',
    '🏀',
    '#f97316',
    'attack',
    ['ลูกบาส', 'Basketball'],
    [
      'ทุกครั้งที่เด้งกำแพงเร็วขึ้นและสะสมแรง (สูงสุด 5 ชั้น) ชนศัตรูแล้วปล่อยแรงทั้งหมด ชั้นละ +0.5',
      'Every wall bounce makes it faster and stores power (up to 5). Its next hit releases it, +0.5 per bounce.',
    ],
    { hp: 9, radius: 9, mass: 1, speed: 50 },
  ),
  puffer: B(
    'puffer',
    '🐡',
    '#fbbf24',
    'tank',
    ['ลูกปักเป้า', 'Pufferfish Ball'],
    [
      'ทุก 4 วินาทีพองตัว 2 วินาที ตัวใหญ่ขึ้นครึ่งหนึ่ง หนักขึ้น ชนแรงสองเท่า และหนามตั้งทิ่มคนที่เข้าใกล้ แต่ช้าลง',
      'Every 4 s puffs up for 2 s: half again as big, heavier, hits twice as hard and its spikes prick anyone close, but slower.',
    ],
    { hp: 12.5, radius: 9, mass: 1.1, speed: 46 },
  ),
  mask: B(
    'mask',
    '🎭',
    '#a855f7',
    'magic',
    ['ลูกหน้ากาก', 'Mask Ball'],
    [
      'ครั้งเดียวต่อไฟต์: พอเลือดต่ำกว่า 25% สลับเปอร์เซ็นต์เลือดกับศัตรูทันที (ถ้าศัตรูเหลือมากกว่า)',
      'Once a fight: when it drops below 25% HP it swaps HP percentages with the enemy (if the enemy has more).',
    ],
    { hp: 6.5, radius: 9, mass: 1, speed: 48 },
  ),
  magician: B(
    'magician',
    '🎩',
    '#312e81',
    'magic',
    ['ลูกนักมายากล', 'Magician Ball'],
    [
      'ทุก 5 วินาทีร่ายมนตร์สลับที่กับศัตรู ทั้งตำแหน่งและทิศที่วิ่ง ศัตรูงงไปครู่หนึ่งและเจ็บ 1',
      'Every 5 s swaps places with the enemy, position and heading both. The enemy is dazed for a moment and takes 1.',
    ],
    { hp: 11, radius: 9, mass: 1, speed: 50 },
  ),
  shark: B(
    'shark',
    '🦈',
    '#64748b',
    'attack',
    ['ลูกฉลาม', 'Shark Ball'],
    [
      'ว่ายวนไปดักด้านหลังศัตรู ศัตรูหนีอยู่จะเร่งไล่ ชนจากด้านหลังแรงสองเท่า',
      'Circles round behind the enemy and speeds up while it flees. Hitting it from behind deals double.',
    ],
    { hp: 13.5, radius: 9, mass: 1, speed: 52 },
  ),
  raccoon: B(
    'raccoon',
    '🦝',
    '#78716c',
    'trick',
    ['ลูกแรคคูน', 'Raccoon Ball'],
    [
      'ชนแต่ละครั้งขโมยแรงชนและความเร็วของศัตรูมาเป็นของตัวเอง (สูงสุด 5 ครั้ง) ศัตรูอ่อนลงจนจบไฟต์',
      'Every hit steals some of the enemy power and speed for itself (up to 5 times). The enemy stays weaker all fight.',
    ],
    { hp: 11.5, radius: 9, mass: 1, speed: 50 },
  ),
  bell: B(
    'bell',
    '🔔',
    '#eab308',
    'attack',
    ['ลูกระฆัง', 'Bell Ball'],
    [
      'ทุกครั้งที่ชนโดน เสียงก้องตีซ้ำอีกครั้ง 1 วินาทีต่อมา แรง 60% ของครั้งนั้น',
      'Every hit rings again a second later for 60% of that hit.',
    ],
    { hp: 14, radius: 9, mass: 1.1, speed: 48 },
  ),
  drum: B(
    'drum',
    '🥁',
    '#dc2626',
    'trick',
    ['ลูกกลอง', 'Drum Ball'],
    [
      'ตีกลองเองทุก 2.2 วินาที และทุกครั้งที่แตะดันลูกได้อีกครึ่งจังหวะ (สูงสุด 4) ชนครั้งต่อไปปล่อยจังหวะละ +0.5',
      'Beats itself every 2.2 s, and every push tap adds half a beat (up to 4). The next hit releases +0.5 per beat.',
    ],
    { hp: 10.5, radius: 9, mass: 1, speed: 48 },
  ),
  sprout: B(
    'sprout',
    '🌱',
    '#65a30d',
    'tank',
    ['ลูกต้นกล้า', 'Sprout Ball'],
    [
      'ทุก 4 วินาทีปลูกต้นไม้กลางสนาม อยู่ 7 วินาที ลูกไหนก็เด้งชนต้นไม้ได้ ศัตรูชนโดน 1 ตัวเองชนแล้วพุ่งเร็วขึ้น',
      'Every 4 s grows a tree in the arena for 7 s. Balls bounce off trees: the enemy takes 1, the sprout gets a burst of speed.',
    ],
    { hp: 12, radius: 9, mass: 1.1, speed: 46 },
  ),
  balloon: B(
    'balloon',
    '🎈',
    '#f43f5e',
    'tank',
    ['ลูกโป่ง', 'Balloon Ball'],
    [
      'เบาหวิว ยิ่งโดนชนแรงยิ่งกระเด็นไกลแต่เจ็บน้อยลง แต่ของแหลม (ใบมีด ลูกศร เบ็ด หนาม) โดนแรงสองเท่า',
      'Feather light: the harder it is bumped, the further it flies and the less it hurts. Sharp things (blades, bolts, hooks, thorns) hurt double.',
    ],
    { hp: 15.5, radius: 10, mass: 0.6, speed: 46 },
  ),
  seer: B(
    'seer',
    '👁️',
    '#8b5cf6',
    'magic',
    ['ลูกเนตรทำนาย', 'Seer Ball'],
    [
      'ทุก 5 วินาทีตาเรืองมองเห็นอนาคต การโจมตีครั้งถัดไป (ชน กระสุน ดาวตก) หลบได้แน่นอน แล้วสวนกลับทันที 1',
      'Every 5 s its eye sees ahead: the next attack (bump, shot or meteor) misses for sure, and it counters at once for 1.',
    ],
    { hp: 9, radius: 9, mass: 1, speed: 48 },
  ),
  samurai: B(
    'samurai',
    '⚔️',
    '#dc2626',
    'attack',
    ['ลูกซามูไร', 'Samurai Ball'],
    [
      'ตั้งท่าชักดาบ (วิ่งช้าลง) พอศัตรูเข้าระยะ ฟันฉับเดียวแรง 2 แล้วต้องตั้งท่าใหม่ 5 วินาที',
      'Holds a draw-sword stance (moving slower). When the enemy comes close, one slash for 2, then 5 s to set the stance again.',
    ],
    { hp: 9, radius: 9, mass: 1, speed: 48 },
  ),
  rubber: B(
    'rubber',
    '🥊',
    '#ef4444',
    'ranged',
    ['ลูกแขนยาง', 'Rubber Arm Ball'],
    [
      'ทุก 3.5 วินาทียืดแขนต่อยศัตรูที่อยู่ไม่ไกล แรง 1 จนกระเด็น แล้วดีดตัวพุ่งตามไป',
      'Every 3.5 s stretches an arm to punch a nearby enemy for 1, knocking it away, then springs after it.',
    ],
    { hp: 11, radius: 9, mass: 1, speed: 48 },
  ),
  wave: B(
    'wave',
    '🌊',
    '#0ea5e9',
    'magic',
    ['ลูกคลื่นพลัง', 'Energy Wave Ball'],
    [
      'ทุก 5.5 วินาทีหยุดชาร์จพลัง 1 วินาที (ระหว่างนั้นโดนแรงขึ้น) แล้วยิงคลื่นลำใหญ่ไปทางที่ล็อกเป้าไว้ แรง 4 หลบทันก็รอด',
      'Every 5.5 s stops to charge for 1 s (taking more damage meanwhile), then fires a huge wave where it locked on, for 4. Dodge it and you are safe.',
    ],
    { hp: 10, radius: 9, mass: 1, speed: 48 },
  ),
  barrier: B(
    'barrier',
    '🛡️',
    '#06b6d4',
    'tank',
    ['ลูกบาเรีย', 'Barrier Ball'],
    [
      'ทุก 4.5 วินาทีกางบาเรียหกเหลี่ยม 2.5 วินาที สะท้อนกระสุนกลับหาคนยิง กันลำแสงและดาวตก และดีดคนที่พุ่งเข้าชนกระเด็นเจ็บ 1',
      'Every 4.5 s raises a hex barrier for 2.5 s: shots bounce back at their shooter, beams and meteors are blocked, and bumpers get flung away for 1.',
    ],
    { hp: 14, radius: 9, mass: 1.1, speed: 46 },
  ),
};

export const BALL_IDS = Object.keys(BALLS) as BallId[];
