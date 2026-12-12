/**
 * The ball roster. Stats are in arena units (the arena is 100 × 150) and per second.
 * Abilities themselves live in sim.ts; this file is the data and the text players read.
 */
export type BallId = 'chili' | 'coconut' | 'turtle' | 'rocket' | 'ice' | 'mosquito' | 'math' | 'hook';

export interface BallDef {
  id: BallId;
  emoji: string;
  /** Main colour of the ball. */
  color: string;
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

export const BALLS: Record<BallId, BallDef> = {
  chili: {
    id: 'chili',
    emoji: '🌶️',
    color: '#e63946',
    name: { th: 'ลูกพริกขี้หนู', en: 'Chili Ball' },
    ability: {
      th: 'ยิ่งชนยิ่งร้อน ชนครั้งต่อไปแรงขึ้น ครบ 5 ครั้งระเบิดเผ็ด ทะลุเปลือกได้',
      en: 'Every hit heats it up and hits harder. The 5th hit explodes, straight through shells.',
    },
    hp: 100,
    radius: 9,
    mass: 1,
    speed: 81,
    contact: 7,
  },
  coconut: {
    id: 'coconut',
    emoji: '🥥',
    color: '#8d5a3b',
    name: { th: 'ลูกมะพร้าว', en: 'Coconut Ball' },
    ability: {
      th: 'เปลือกแข็งรับดาเมจไว้ครึ่งหนึ่ง เปลือกแตกแล้วได้น้ำมะพร้าวฟื้นเลือด 20',
      en: 'Its shell soaks half the damage. When it cracks, coconut water heals 20.',
    },
    hp: 100,
    radius: 10,
    mass: 1.3,
    speed: 68,
    contact: 8,
  },
  turtle: {
    id: 'turtle',
    emoji: '🐢',
    color: '#2a9d55',
    name: { th: 'ลูกเต่า', en: 'Turtle Ball' },
    ability: {
      th: 'ทุก 5 วินาทีหดเข้ากระดอง 2 วินาที ไม่เจ็บเลย แล้วปล่อยแรงกระแทกคืนเท่าที่โดน',
      en: 'Every 5 s hides in its shell for 2 s, then blasts back the damage it blocked.',
    },
    hp: 120,
    radius: 10,
    mass: 1.6,
    speed: 60,
    contact: 8,
  },
  rocket: {
    id: 'rocket',
    emoji: '🚀',
    color: '#7c5cff',
    name: { th: 'ลูกจรวด', en: 'Rocket Ball' },
    ability: {
      th: 'ทุก 3 วินาทีพุ่งใส่ศัตรูแรง 22 แต่ถ้าพลาดไปชนกำแพงจะมึน',
      en: 'Every 3 s dashes at the enemy for 22, but crashing into a wall stuns it.',
    },
    hp: 95,
    radius: 9,
    mass: 1,
    speed: 75,
    contact: 7,
  },
  ice: {
    id: 'ice',
    emoji: '🧊',
    color: '#5ec8f2',
    name: { th: 'ลูกน้ำแข็งไส', en: 'Shaved Ice Ball' },
    ability: {
      th: 'ชนแล้วศัตรูช้าลง โดนครบ 2 ครั้งแข็งทั้งลูก 1.5 วินาที ตอนแข็งโดนลูกน้ำแข็งชนแรงสองเท่า',
      en: 'Hits slow the enemy. Two hits freeze it solid for 1.5 s, and frozen enemies take double.',
    },
    hp: 110,
    radius: 9,
    mass: 1,
    speed: 75,
    contact: 8,
  },
  mosquito: {
    id: 'mosquito',
    emoji: '🦟',
    color: '#4a4e69',
    name: { th: 'ลูกยุงลาย', en: 'Mosquito Ball' },
    ability: {
      th: 'ตัวเล็ก เร็ว ดูดเลือด ตีได้เท่าไรได้เลือดคืนครึ่งหนึ่ง',
      en: 'Small and fast. Drinks back half the damage it deals.',
    },
    hp: 100,
    radius: 8.5,
    mass: 0.7,
    speed: 99,
    contact: 8,
  },
  math: {
    id: 'math',
    emoji: '🧮',
    color: '#1d6fe0',
    name: { th: 'ลูกเลขไทย', en: 'Math Ball' },
    ability: {
      th: 'ชนทีไรสุ่มโจทย์เลข แล้วตีแรงตามคำตอบ (เกิน 20 ใช้หลักหน่วย) ได้ 0 ก็วืด',
      en: 'Every hit rolls a sum and hits as hard as the answer (over 20: last digit; 0 misses).',
    },
    hp: 100,
    radius: 9,
    mass: 1,
    speed: 78,
    contact: 0,
  },
  hook: {
    id: 'hook',
    emoji: '🎣',
    color: '#f4a261',
    name: { th: 'ลูกเบ็ดตกปลา', en: 'Fishing Hook Ball' },
    ability: {
      th: 'ทุก 4 วินาทีเหวี่ยงเบ็ดเกี่ยวศัตรูแล้วกระชาก ถ้าศัตรูกระเด็นไปชนกำแพงโดนเพิ่ม',
      en: 'Every 4 s hooks the enemy and yanks it. Slamming into a wall hurts extra.',
    },
    hp: 100,
    radius: 9,
    mass: 1,
    speed: 72,
    contact: 8,
  },
};

export const BALL_IDS = Object.keys(BALLS) as BallId[];
