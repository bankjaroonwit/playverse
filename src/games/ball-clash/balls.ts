/**
 * The ball roster. Stats are in arena units (the arena is 100 × 150) and per second.
 * Every ball has 100 HP and an ordinary bump deals just 1, so fights are won with
 * skills. `skill` scales all of a ball's skill damage (it is what balancing tunes),
 * and `bump` gives balls without an attacking skill a heavier body (raw damage added
 * to each bump). In ability texts `{n}` is a raw damage number: it is shown as the
 * damage it really deals (n × DAMAGE_PER_RAW × skill).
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
  | 'barrier'
  | 'spider'
  | 'octopus'
  | 'kangaroo'
  | 'dice'
  | 'coin'
  | 'sniper'
  | 'hedgehog'
  | 'snake'
  | 'firecracker'
  | 'watermelon'
  | 'snail'
  | 'voodoo'
  | 'portal';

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
  /** Multiplies every bit of skill damage this ball deals. */
  skill: number;
  /** Raw damage added to each of its bumps (for balls whose skill does not attack). */
  bump: number;
  radius: number;
  mass: number;
  /** Cruising speed. */
  speed: number;
}

/** What one raw damage point takes off the HP (sim.ts uses the same scale). */
export const DAMAGE_PER_RAW = 1.7;
export const START_HP = 100;

/** Show `{n}` raw damage numbers as the damage they really deal. */
function shown(text: string, skill: number): string {
  return text.replace(/\{([\d.]+)\}/g, (_, n: string) => `${Math.round(Number(n) * DAMAGE_PER_RAW * skill)}`);
}

const B = (
  id: BallId,
  emoji: string,
  color: string,
  role: Role,
  name: [string, string],
  ability: [string, string],
  stats: { radius: number; mass: number; speed: number; skill?: number; bump?: number },
): BallDef => {
  const skill = stats.skill ?? 1;
  return {
    id,
    emoji,
    color,
    role,
    name: { th: name[0], en: name[1] },
    ability: { th: shown(ability[0], skill), en: shown(ability[1], skill) },
    hp: START_HP,
    skill,
    bump: stats.bump ?? 0,
    radius: stats.radius,
    mass: stats.mass,
    speed: stats.speed,
  };
};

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
    { radius: 10.3, mass: 1, speed: 52, skill: 0.93 },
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
    { radius: 9.8, mass: 0.9, speed: 52, skill: 0.73 },
  ),
  rocket: B(
    'rocket',
    '🚀',
    '#7c5cff',
    'attack',
    ['ลูกจรวด', 'Rocket Ball'],
    [
      'ทุก 3.5 วินาทีพุ่งใส่ศัตรูแรง {10} แต่ถ้าพลาดไปชนกำแพงจะมึน',
      'Every 3.5 s dashes at the enemy for {10}, but crashing into a wall stuns it.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 0.81 },
  ),
  coconut: B(
    'coconut',
    '🥥',
    '#8d5a3b',
    'tank',
    ['ลูกมะพร้าว', 'Coconut Ball'],
    [
      'เปลือกแข็งรับดาเมจไว้ครึ่งหนึ่ง เปลือกแตกแล้วได้น้ำมะพร้าวฟื้นเลือด 15 · ชนแรง {5}',
      'Its shell soaks half the damage. When it cracks, coconut water heals 15. Bumps for {5}.',
    ],
    { radius: 11.5, mass: 1.3, speed: 44, bump: 5, skill: 0.66 },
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
    { radius: 11.5, mass: 1.6, speed: 40, skill: 1.84 },
  ),
  brick: B(
    'brick',
    '🧱',
    '#b5532c',
    'tank',
    ['ลูกก้อนอิฐ', 'Brick Ball'],
    [
      'หนักและช้า ชนแล้วศัตรูกระเด็นแรง ถ้าไปชนกำแพงโดนเพิ่มอีก {5}',
      'Heavy and slow. Its hits send enemies flying, and a wall slam adds {5}.',
    ],
    { radius: 12.1, mass: 2.4, speed: 34, skill: 1.5 },
  ),
  math: B(
    'math',
    '🧮',
    '#1d6fe0',
    'magic',
    ['ลูกเลขไทย', 'Math Ball'],
    [
      'ชนทีไรสุ่มโจทย์เลข แล้วตีแรงตามคำตอบ (คำตอบ 10 = แรง {15} · เกิน 20 ใช้หลักหน่วย) ได้ 0 ก็วืด',
      'Every hit rolls a sum and hits as hard as the answer (an answer of 10 hits for {15}; over 20: last digit; 0 misses).',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 0.53 },
  ),
  mirror: B(
    'mirror',
    '🪞',
    '#b8c4d6',
    'magic',
    ['ลูกกระจก', 'Mirror Ball'],
    [
      'ทุก 4 วินาทีสร้างร่างโคลนพุ่งไปหาศัตรู โดนโคลนเจ็บ {7.5} แล้วโคลนแตก',
      'Every 4 s sends a mirror clone at the enemy. A clone hits for {7.5}, then shatters.',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 0.82 },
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
    { radius: 10.3, mass: 1.2, speed: 40, skill: 0.83 },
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
    { radius: 10.3, mass: 1, speed: 46, skill: 1.03 },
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
    { radius: 10.3, mass: 1, speed: 46, skill: 0.8 },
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
    { radius: 10.3, mass: 0.9, speed: 46, skill: 1.84 },
  ),
  mosquito: B(
    'mosquito',
    '🦟',
    '#4a4e69',
    'trick',
    ['ลูกยุงลาย', 'Mosquito Ball'],
    [
      'ตัวเล็ก เร็ว ดูดเลือด ตีได้เท่าไรได้เลือดคืน 35% · ชนแรง {5}',
      'Small and fast. Drinks back 35% of the damage it deals. Bumps for {5}.',
    ],
    { radius: 9.2, mass: 0.7, speed: 62, bump: 5, skill: 0.7 },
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
    { radius: 10.3, mass: 1, speed: 48, skill: 0.96 },
  ),
  ice: B(
    'ice',
    '🧊',
    '#5ec8f2',
    'trick',
    ['ลูกน้ำแข็งไส', 'Shaved Ice Ball'],
    [
      'ชนแล้วศัตรูช้าลง โดนครบ 2 ครั้งแข็งทั้งลูก 1.8 วินาที ชนตอนแข็งแรง {20}',
      'Hits slow the enemy. Two hits freeze it solid for 1.8 s, and hitting a frozen enemy deals {20}.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 4.2 },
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
    { radius: 10.3, mass: 1, speed: 48, skill: 1.26 },
  ),
  cat: B(
    'cat',
    '🐱',
    '#f4a259',
    'luck',
    ['ลูกแมวเก้าชีวิต', 'Nine Lives Ball'],
    ['ตายแล้วฟื้นได้ 1 ครั้ง ด้วยเลือดครึ่งหลอด · ชนแรง {5}', 'Comes back once, with half its HP. Bumps for {5}.'],
    { radius: 9.8, mass: 0.9, speed: 54, bump: 5, skill: 0.48 },
  ),
  egg: B(
    'egg',
    '🥚',
    '#f3e9d2',
    'luck',
    ['ลูกไข่ไดโน', 'Dino Egg Ball'],
    [
      'เริ่มต้นเปราะ ถ้ารอดครบ 8 วินาทีจะฟักเป็นไดโนเสาร์ ตัวใหญ่ เลือด +40 และชนแรง {4}',
      'Starts fragile. Survive 8 s and it hatches into a dinosaur: bigger, +40 HP, bumps for {4}.',
    ],
    { radius: 9.8, mass: 0.9, speed: 44, skill: 1.05 },
  ),
  magnet: B(
    'magnet',
    '🧲',
    '#e63946',
    'magic',
    ['ลูกแม่เหล็ก', 'Magnet Ball'],
    [
      'สลับขั้วทุก 4 วินาที ขั้วดูดลากศัตรูเข้าหา ขั้วผลักดันศัตรูไปชนกำแพงโดนเพิ่ม {15}',
      'Flips poles every 4 s: pull drags the enemy in, push shoves it into the walls for {15} more.',
    ],
    { radius: 10.3, mass: 1.2, speed: 46, skill: 1.8 },
  ),
  lightning: B(
    'lightning',
    '⚡',
    '#1e40af',
    'ranged',
    ['ลูกสายฟ้า', 'Thunder Ball'],
    [
      'ทุก 3.5 วินาทีฟาดสายฟ้าใส่ศัตรูที่อยู่ใกล้ แรง {5} และช็อตชะงักไปครู่หนึ่ง',
      'Every 3.5 s strikes a nearby enemy with lightning for {5} and stuns it briefly.',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 1.02 },
  ),
  slime: B(
    'slime',
    '🟢',
    '#4ade80',
    'tank',
    ['ลูกสไลม์', 'Slime Ball'],
    [
      'ตัวหนึบ ดาเมจที่โดนลดลง 20% และเลือดค่อย ๆ ฟื้นเองตลอดเวลา · ชนแรง {5}',
      'Squishy: takes 20% less damage and slowly regrows HP the whole time. Bumps for {5}.',
    ],
    { radius: 10.9, mass: 1.1, speed: 42, bump: 5, skill: 0.64 },
  ),
  bomb: B(
    'bomb',
    '💣',
    '#2b2d42',
    'attack',
    ['ลูกระเบิด', 'Bomb Ball'],
    [
      'ชนวนไหม้ครบทุก 5 วินาทีระเบิดตูม ศัตรูที่อยู่ใกล้โดน {17.5} ตัวเองเจ็บนิดหน่อย',
      'Every 5 s the fuse burns down and it blows up: {17.5} to a nearby enemy, a little to itself.',
    ],
    { radius: 10.3, mass: 1.1, speed: 48, skill: 1.08 },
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
    { radius: 10.3, mass: 0.9, speed: 52, skill: 1.5 },
  ),
  boomerang: B(
    'boomerang',
    '🪃',
    '#f59e0b',
    'ranged',
    ['ลูกบูมเมอแรง', 'Boomerang Ball'],
    [
      'ทุก 3 วินาทีขว้างบูมเมอแรง โดนได้ทั้งขาไปและขากลับ ครั้งละ {5}',
      'Every 3 s throws a boomerang that can hit on the way out and on the way back, {5} each.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 0.83 },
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
    { radius: 9.2, mass: 0.8, speed: 58, skill: 0.95 },
  ),
  durian: B(
    'durian',
    '🌵',
    '#a3b13a',
    'tank',
    ['ลูกทุเรียน', 'Durian Ball'],
    [
      'หนามยาวรอบตัว ศัตรูแค่เฉียดเข้ามาในระยะหนามก็โดนทิ่ม {3.5} ไม่ต้องชนตรง ๆ',
      'Covered in long spikes: an enemy that merely comes within their reach gets pricked for {3.5}, no bump needed.',
    ],
    { radius: 10.9, mass: 1.3, speed: 40, skill: 1.2 },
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
    { radius: 10.3, mass: 1, speed: 46, skill: 0.93 },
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
    { radius: 10.3, mass: 1, speed: 48, skill: 1.74 },
  ),
  bowling: B(
    'bowling',
    '🎳',
    '#3730a3',
    'tank',
    ['ลูกโบว์ลิ่ง', 'Bowling Ball'],
    [
      'หนักมาก ชนแรงตามความเร็วตอนชน ({4}–{14}) ยิ่งวิ่งเร็วยิ่งแรง แตะดันลูกช่วยเร่งได้',
      'Very heavy, and hits as hard as it is rolling. Push it with cheers to make it hit harder.',
    ],
    { radius: 11.5, mass: 2.1, speed: 42, skill: 0.73 },
  ),
  yinyang: B(
    'yinyang',
    '☯️',
    '#e5e7eb',
    'magic',
    ['ลูกหยินหยาง', 'Yin-Yang Ball'],
    [
      'สมดุล: เลือดเกินครึ่งโดนเบาลง 20% พอเลือดต่ำกว่าครึ่งชนแรง {8}',
      'Balance: above half HP it takes 20% less, below half its bumps deal {8}.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 1.55 },
  ),
  clock: B(
    'clock',
    '⏰',
    '#fbbf24',
    'magic',
    ['ลูกนาฬิกา', 'Clock Ball'],
    [
      'ทุก 6 วินาทีย้อนเวลา เลือดกลับไปเท่ากับเมื่อ 3 วินาทีก่อน (ได้คืนสูงสุด 12) · ชนแรง {5}',
      'Every 6 s rewinds time: HP goes back to what it was 3 s ago (up to 12 back). Bumps for {5}.',
    ],
    { radius: 10.3, mass: 1, speed: 48, bump: 5, skill: 0.43 },
  ),
  meteor: B(
    'meteor',
    '☄️',
    '#1e1b4b',
    'ranged',
    ['ลูกดาวตก', 'Meteor Ball'],
    [
      'ทุก 4 วินาทีเรียกดาวตกลงตรงที่ศัตรูกำลังจะไป 1 วินาทีต่อมาตูม {17.5} ถ้าหลบทันก็รอด',
      'Every 4 s calls a meteor where the enemy is heading. A second later it lands for {17.5}, if it is still there.',
    ],
    { radius: 10.3, mass: 1, speed: 46, skill: 0.95 },
  ),
  basketball: B(
    'basketball',
    '🏀',
    '#f97316',
    'attack',
    ['ลูกบาส', 'Basketball'],
    [
      'ทุกครั้งที่เด้งกำแพงเร็วขึ้นและสะสมแรง (สูงสุด 5 ชั้น) ชนศัตรูแล้วปล่อยแรงทั้งหมด ชั้นละ +{2.5}',
      'Every wall bounce makes it faster and stores power (up to 5). Its next hit releases it, +{2.5} per bounce.',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 0.83 },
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
    { radius: 10.3, mass: 1.1, speed: 46, skill: 1.46 },
  ),
  mask: B(
    'mask',
    '🎭',
    '#a855f7',
    'magic',
    ['ลูกหน้ากาก', 'Mask Ball'],
    [
      'ครั้งเดียวต่อไฟต์: พอเลือดต่ำกว่า 20% (หรือเลือดน้อยกว่าตอนใกล้หมดเวลา) สลับเปอร์เซ็นต์เลือดกับศัตรู (ตอนเลือดต่ำได้คืนไม่เกิน 35%) · ชนแรง {5}',
      'Once a fight: below 20% HP (or behind as time runs out) it swaps HP percentages with the enemy (from low HP it gets back at most 35%). Bumps for {5}.',
    ],
    { radius: 10.3, mass: 1, speed: 48, bump: 5, skill: 0.32 },
  ),
  magician: B(
    'magician',
    '🎩',
    '#312e81',
    'magic',
    ['ลูกนักมายากล', 'Magician Ball'],
    [
      'ทุก 5 วินาทีร่ายมนตร์สลับที่กับศัตรู ทั้งตำแหน่งและทิศที่วิ่ง ศัตรูงงไปครู่หนึ่งและเจ็บ {5}',
      'Every 5 s swaps places with the enemy, position and heading both. The enemy is dazed for a moment and takes {5}.',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 1.3 },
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
    { radius: 10.3, mass: 1, speed: 52, skill: 2.44 },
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
    { radius: 10.3, mass: 1, speed: 50, skill: 1.91 },
  ),
  bell: B(
    'bell',
    '🔔',
    '#eab308',
    'attack',
    ['ลูกระฆัง', 'Bell Ball'],
    ['ทุกครั้งที่ชนโดน เสียงระฆังก้องตีซ้ำอีกครั้ง 1 วินาทีต่อมา แรง {5}', 'Every hit rings again a second later for {5}.'],
    { radius: 10.3, mass: 1.1, speed: 48, skill: 1.15 },
  ),
  drum: B(
    'drum',
    '🥁',
    '#dc2626',
    'trick',
    ['ลูกกลอง', 'Drum Ball'],
    [
      'ตีกลองเองทุก 2.2 วินาที และทุกครั้งที่แตะดันลูกได้อีกเศษหนึ่งส่วนสามจังหวะ (สูงสุด 4) ชนครั้งต่อไปปล่อยจังหวะละ +{2.5}',
      'Beats itself every 2.2 s, and every push tap adds a third of a beat (up to 4). The next hit releases +{2.5} per beat.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 1.14 },
  ),
  sprout: B(
    'sprout',
    '🌱',
    '#65a30d',
    'tank',
    ['ลูกต้นกล้า', 'Sprout Ball'],
    [
      'ทุก 4 วินาทีปลูกต้นไม้กลางสนาม อยู่ 7 วินาที ลูกไหนก็เด้งชนต้นไม้ได้ ศัตรูชนโดน {5} ตัวเองชนแล้วพุ่งเร็วขึ้น',
      'Every 4 s grows a tree in the arena for 7 s. Balls bounce off trees: the enemy takes {5}, the sprout gets a burst of speed.',
    ],
    { radius: 10.3, mass: 1.1, speed: 46, skill: 1.29 },
  ),
  balloon: B(
    'balloon',
    '🎈',
    '#f43f5e',
    'tank',
    ['ลูกโป่ง', 'Balloon Ball'],
    [
      'เบาหวิว ยิ่งโดนชนแรงยิ่งกระเด็นไกลแต่เจ็บน้อยลง แต่ของแหลม (ใบมีด ลูกศร เบ็ด หนาม) โดนแรงสองเท่า · ชนแรง {5}',
      'Feather light: the harder it is bumped, the further it flies and the less it hurts. Sharp things (blades, bolts, hooks, thorns) hurt double. Bumps for {5}.',
    ],
    { radius: 11.5, mass: 0.6, speed: 46, bump: 5, skill: 0.81 },
  ),
  seer: B(
    'seer',
    '👁️',
    '#8b5cf6',
    'magic',
    ['ลูกเนตรทำนาย', 'Seer Ball'],
    [
      'ทุก 5 วินาทีตาเรืองมองเห็นอนาคต การโจมตีครั้งถัดไป (ชน กระสุน ดาวตก) หลบได้แน่นอน แล้วสวนกลับทันที {5}',
      'Every 5 s its eye sees ahead: the next attack (bump, shot or meteor) misses for sure, and it counters at once for {5}.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 1.32 },
  ),
  samurai: B(
    'samurai',
    '⚔️',
    '#dc2626',
    'attack',
    ['ลูกซามูไร', 'Samurai Ball'],
    [
      'ตั้งท่าชักดาบ (วิ่งช้าลง) พอศัตรูเข้าระยะ ฟันฉับเดียวแรง {10} แล้วต้องตั้งท่าใหม่ 5 วินาที',
      'Holds a draw-sword stance (moving slower). When the enemy comes close, one slash for {10}, then 5 s to set the stance again.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 0.91 },
  ),
  rubber: B(
    'rubber',
    '🥊',
    '#ef4444',
    'ranged',
    ['ลูกแขนยาง', 'Rubber Arm Ball'],
    [
      'ทุก 3.5 วินาทียืดแขนต่อยศัตรูที่อยู่ไม่ไกล แรง {5} จนกระเด็น แล้วดีดตัวพุ่งตามไป',
      'Every 3.5 s stretches an arm to punch a nearby enemy for {5}, knocking it away, then springs after it.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 1.22 },
  ),
  wave: B(
    'wave',
    '🌊',
    '#0ea5e9',
    'magic',
    ['ลูกคลื่นพลัง', 'Energy Wave Ball'],
    [
      'ทุก 5.5 วินาทีหยุดชาร์จพลัง 1 วินาที (ระหว่างนั้นโดนแรงขึ้น) แล้วยิงคลื่นลำใหญ่ไปทางที่ล็อกเป้าไว้ แรง {20} หลบทันก็รอด',
      'Every 5.5 s stops to charge for 1 s (taking more damage meanwhile), then fires a huge wave where it locked on, for {20}. Dodge it and you are safe.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 0.88 },
  ),
  barrier: B(
    'barrier',
    '🛡️',
    '#06b6d4',
    'tank',
    ['ลูกบาเรีย', 'Barrier Ball'],
    [
      'ทุก 4.5 วินาทีกางบาเรียหกเหลี่ยม 2.5 วินาที สะท้อนกระสุนกลับหาคนยิง กันลำแสงและดาวตก และดีดคนที่พุ่งเข้าชนกระเด็นเจ็บ {5}',
      'Every 4.5 s raises a hex barrier for 2.5 s: shots bounce back at their shooter, beams and meteors are blocked, and bumpers get flung away for {5}.',
    ],
    { radius: 10.3, mass: 1.1, speed: 46, skill: 1.9 },
  ),
  spider: B(
    'spider',
    '🕷️',
    '#1f2937',
    'trick',
    ['ลูกแมงมุม', 'Spider Ball'],
    [
      'ทุก 5 วินาทียิงใยไปติดศัตรู ใยรั้งไว้กับจุดที่โดน หนีไปไหนไม่ได้ 3 วินาที พอใยขาดเจ็บ {8}',
      'Every 5 s shoots a web that pins the enemy to the spot it hit for 3 s. When the web snaps it takes {8}.',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 1.32 },
  ),
  octopus: B(
    'octopus',
    '🐙',
    '#a855f7',
    'trick',
    ['ลูกปลาหมึก', 'Octopus Ball'],
    [
      'ทุก 5 วินาทีพ่นหมึกใส่ศัตรูที่อยู่ใกล้ เจ็บ {6} และใช้สกิลไม่ได้ 2.5 วินาที',
      'Every 5 s sprays ink at a nearby enemy: {6} damage, and it cannot use its skill for 2.5 s.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 0.96 },
  ),
  kangaroo: B(
    'kangaroo',
    '🦘',
    '#c2410c',
    'attack',
    ['ลูกจิงโจ้', 'Kangaroo Ball'],
    [
      'ทุก 4.5 วินาทีกระโดดลอยข้ามสนาม (ระหว่างลอยไม่มีอะไรโดน) แล้วกระทืบลงตรงที่ศัตรูอยู่ แรง {12}',
      'Every 4.5 s leaps across the arena (nothing can touch it in the air) and stomps down where the enemy is, for {12}.',
    ],
    { radius: 10.3, mass: 1.1, speed: 48, skill: 0.64 },
  ),
  dice: B(
    'dice',
    '🎲',
    '#f8fafc',
    'luck',
    ['ลูกเต๋า', 'Dice Ball'],
    [
      'ทุก 3 วินาทีทอยเต๋า ชนครั้งต่อไปแรงตามแต้ม (6 แต้ม +{9.6}) แต่ถ้าออก 1 เจ็บเอง',
      'Rolls a die every 3 s. Its next hit lands as hard as the roll (a six adds {9.6}), but a one hurts itself.',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 1.35 },
  ),
  coin: B(
    'coin',
    '🪙',
    '#eab308',
    'luck',
    ['ลูกเหรียญ', 'Coin Ball'],
    [
      'ชนทีไรโยนเหรียญ ออกหัวชนแรงขึ้น {7} ออกก้อยศัตรูได้เลือดคืนนิดหน่อย',
      'Flips a coin on every hit: heads adds {7}, tails gives the enemy a little HP back.',
    ],
    { radius: 10.3, mass: 1, speed: 52, skill: 1.75 },
  ),
  sniper: B(
    'sniper',
    '🎯',
    '#166534',
    'ranged',
    ['ลูกสไนเปอร์', 'Sniper Ball'],
    [
      'ทุก 5 วินาทีหยุดเล็ง เลเซอร์จุดแดงตามศัตรู แล้วล็อกเป้ายิงนัดเดียวแรง {16} หลบออกจากเส้นทันก็รอด',
      'Every 5 s it stops to aim: a red laser follows the enemy, locks, then fires one {16} shot. Step off the line in time to dodge it.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 0.77 },
  ),
  hedgehog: B(
    'hedgehog',
    '🦔',
    '#92400e',
    'ranged',
    ['ลูกเม่น', 'Hedgehog Ball'],
    [
      'โดนชนทีไรขนตั้ง ยิงหนาม 8 ทิศรอบตัว ดอกละ {2.6}',
      'Every knock makes it bristle and shoot quills in 8 directions, {2.6} each.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 1.81 },
  ),
  snake: B(
    'snake',
    '🐍',
    '#16a34a',
    'trick',
    ['ลูกงู', 'Snake Ball'],
    [
      'ลากตัวยาวตามหลัง ศัตรูชนลำตัวโดนกัด {3} และช้าลง ชนโดนศัตรูทีไรตัวยาวขึ้น',
      'Drags a long body behind it. Touching the body gets the enemy bitten for {3} and slowed. Every hit makes the body longer.',
    ],
    { radius: 10, mass: 1, speed: 52, skill: 2.43 },
  ),
  firecracker: B(
    'firecracker',
    '🧨',
    '#dc2626',
    'trick',
    ['ลูกประทัด', 'Firecracker Ball'],
    [
      'ทุกวินาทีโยนประทัดไปดักทางศัตรู ชนวนไหม้แป๊บเดียวแล้วดังปัง ใครอยู่ใกล้โดน {5} กระเด็น หลบทันก็รอด',
      'Every second it tosses a firecracker ahead of the enemy. Moments later it bangs: {5} and a knock-back, unless the enemy got clear.',
    ],
    { radius: 10.3, mass: 1, speed: 50, skill: 0.65 },
  ),
  watermelon: B(
    'watermelon',
    '🍉',
    '#15803d',
    'tank',
    ['ลูกแตงโม', 'Watermelon Ball'],
    [
      'ตัวใหญ่หนัก พอเลือดต่ำกว่าครึ่งแตกโพละ เมล็ดพุ่งรอบตัว 12 เม็ด เม็ดละ {3.2} แล้วตัวเล็กลงแต่เร็วขึ้น',
      'Big and heavy. Below half HP it bursts, spraying 12 seeds ({3.2} each), then rolls on smaller and faster.',
    ],
    { radius: 12.2, mass: 1.5, speed: 42, skill: 1.78, bump: 2 },
  ),
  snail: B(
    'snail',
    '🐌',
    '#a16207',
    'tank',
    ['ลูกหอยทาก', 'Snail Ball'],
    [
      'ช้า แต่กระดองรับดาเมจจากด้านหลังไว้ 60% และทิ้งเมือกเหนียวไว้ตามทาง ศัตรูกลิ้งผ่านช้าลง',
      'Slow, but its shell takes 60% off hits from behind, and it leaves sticky slime that slows the enemy down.',
    ],
    { radius: 10.3, mass: 1.4, speed: 38, skill: 1.09, bump: 3 },
  ),
  voodoo: B(
    'voodoo',
    '🧸',
    '#c08457',
    'magic',
    ['ลูกตุ๊กตาวูดู', 'Voodoo Ball'],
    ['คำสาปสะท้อน: เจ็บเท่าไร คนทำเจ็บตามครึ่งหนึ่ง', 'Cursed: whoever hurts it takes half of that damage too.'],
    { radius: 10.3, mass: 1, speed: 48, skill: 1.31, bump: 2 },
  ),
  portal: B(
    'portal',
    '🌀',
    '#6d28d9',
    'magic',
    ['ลูกประตูมิติ', 'Portal Ball'],
    [
      'ทุก 5 วินาทีเปิดประตูมิติ วาร์ปไปโผล่ข้างหลังศัตรูแล้วพุ่งชน แรงขึ้น {10}',
      'Every 5 s opens a portal, steps out right behind the enemy and charges it for {10} extra.',
    ],
    { radius: 10.3, mass: 1, speed: 48, skill: 1.01 },
  ),
};

export const BALL_IDS = Object.keys(BALLS) as BallId[];
