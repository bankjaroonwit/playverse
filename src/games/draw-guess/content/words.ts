import { WORDS2 } from './words2';

/**
 * Draw & Guess word pack v1 — concrete, drawable, family friendly (D-011).
 * level 1 = easy, level 2 = harder (worth more points).
 */
export interface Word {
  id: string;
  th: string;
  en: string;
  level: 1 | 2;
}

const W = (id: string, th: string, en: string, level: 1 | 2 = 1): Word => ({ id, th, en, level });

const PACK1: Word[] = [
  // Animals
  W('cat', 'แมว', 'Cat'),
  W('dog', 'หมา', 'Dog'),
  W('elephant', 'ช้าง', 'Elephant'),
  W('fish', 'ปลา', 'Fish'),
  W('snake', 'งู', 'Snake'),
  W('giraffe', 'ยีราฟ', 'Giraffe'),
  W('butterfly', 'ผีเสื้อ', 'Butterfly'),
  W('turtle', 'เต่า', 'Turtle'),
  W('rabbit', 'กระต่าย', 'Rabbit'),
  W('chicken', 'ไก่', 'Chicken'),
  W('spider', 'แมงมุม', 'Spider'),
  W('crab', 'ปู', 'Crab'),
  W('owl', 'นกฮูก', 'Owl', 2),
  W('shark', 'ฉลาม', 'Shark', 2),
  W('dinosaur', 'ไดโนเสาร์', 'Dinosaur', 2),
  W('zebra', 'ม้าลาย', 'Zebra', 2),
  W('octopus', 'ปลาหมึก', 'Octopus', 2),
  W('penguin', 'เพนกวิน', 'Penguin', 2),
  // Food
  W('banana', 'กล้วย', 'Banana'),
  W('watermelon', 'แตงโม', 'Watermelon'),
  W('pizza', 'พิซซ่า', 'Pizza'),
  W('icecream', 'ไอศกรีม', 'Ice cream'),
  W('egg', 'ไข่ดาว', 'Fried egg'),
  W('donut', 'โดนัท', 'Donut'),
  W('bread', 'ขนมปัง', 'Bread'),
  W('cake', 'เค้กวันเกิด', 'Birthday cake', 2),
  W('hotdog', 'ฮอทดอก', 'Hot dog', 2),
  W('pineapple', 'สับปะรด', 'Pineapple', 2),
  W('durian', 'ทุเรียน', 'Durian', 2),
  W('bubbletea', 'ชานมไข่มุก', 'Bubble tea', 2),
  W('burger', 'แฮมเบอร์เกอร์', 'Hamburger', 2),
  W('noodles', 'ก๋วยเตี๋ยว', 'Noodle soup', 2),
  // Objects
  W('umbrella', 'ร่ม', 'Umbrella'),
  W('clock', 'นาฬิกา', 'Clock'),
  W('glasses', 'แว่นตา', 'Glasses'),
  W('scissors', 'กรรไกร', 'Scissors'),
  W('bulb', 'หลอดไฟ', 'Light bulb'),
  W('bicycle', 'จักรยาน', 'Bicycle'),
  W('train', 'รถไฟ', 'Train'),
  W('airplane', 'เครื่องบิน', 'Airplane'),
  W('key', 'กุญแจ', 'Key'),
  W('hat', 'หมวก', 'Hat'),
  W('shoe', 'รองเท้า', 'Shoe'),
  W('balloon', 'ลูกโป่ง', 'Balloon'),
  W('chair', 'เก้าอี้', 'Chair'),
  W('kite', 'ว่าว', 'Kite'),
  W('guitar', 'กีตาร์', 'Guitar', 2),
  W('rocket', 'จรวด', 'Rocket', 2),
  W('parachute', 'ร่มชูชีพ', 'Parachute', 2),
  W('candle', 'เทียน', 'Candle', 2),
  W('camera', 'กล้องถ่ายรูป', 'Camera', 2),
  W('toothbrush', 'แปรงสีฟัน', 'Toothbrush', 2),
  W('anchor', 'สมอเรือ', 'Anchor', 2),
  // Nature & places
  W('rainbow', 'รุ้ง', 'Rainbow'),
  W('moon', 'ดวงจันทร์', 'Moon'),
  W('house', 'บ้าน', 'House'),
  W('tent', 'เต็นท์', 'Tent'),
  W('island', 'เกาะ', 'Island'),
  W('bridge', 'สะพาน', 'Bridge'),
  W('volcano', 'ภูเขาไฟ', 'Volcano', 2),
  W('coconut', 'ต้นมะพร้าว', 'Coconut tree', 2),
  W('castle', 'ปราสาท', 'Castle', 2),
  W('lighthouse', 'ประภาคาร', 'Lighthouse', 2),
  W('waterfall', 'น้ำตก', 'Waterfall', 2),
  W('snowman', 'ตุ๊กตาหิมะ', 'Snowman', 2),
  W('shootingstar', 'ดาวตก', 'Shooting star', 2),
  // People & actions
  W('robot', 'หุ่นยนต์', 'Robot'),
  W('ghost', 'ผี', 'Ghost'),
  W('sleeping', 'นอนหลับ', 'Sleeping'),
  W('swimming', 'ว่ายน้ำ', 'Swimming'),
  W('singing', 'ร้องเพลง', 'Singing'),
  W('astronaut', 'นักบินอวกาศ', 'Astronaut', 2),
  W('pirate', 'โจรสลัด', 'Pirate', 2),
  W('mermaid', 'นางเงือก', 'Mermaid', 2),
  W('chef', 'พ่อครัว', 'Chef', 2),
  W('dancing', 'เต้นรำ', 'Dancing', 2),
  W('fishing', 'ตกปลา', 'Fishing', 2),
  W('sneeze', 'จาม', 'Sneezing', 2),
];

/** All words: pack v1 + pack v2. */
export const WORDS: Word[] = [...PACK1, ...WORDS2];
