import { DEEP } from './deep';
import { PACK2, type Row } from './pack2';

/**
 * Quiz Mayhem content pack v1 — family friendly (D-011), Thai and English.
 * `answer` is the index of the correct choice in BOTH languages (choices are parallel).
 * The game shuffles choice order at runtime, so the correct answer is often listed first here.
 */
export const CATEGORIES = [
  'science',
  'nature',
  'world',
  'thai',
  'history',
  'math',
  'food',
  'sports',
  'tech',
  'arts',
  'body',
  'everyday',
] as const;
export type QuestionCategory = (typeof CATEGORIES)[number];

/** easy = the family pack; deep = harder questions (content/deep.ts). */
export type QuestionLevel = 'easy' | 'deep';

export interface Question {
  id: string;
  category: QuestionCategory;
  q: { th: string; en: string };
  choices: { th: [string, string, string, string]; en: [string, string, string, string] };
  answer: 0 | 1 | 2 | 3;
  level: QuestionLevel;
}

const Q = (
  id: string,
  category: QuestionCategory,
  th: string,
  en: string,
  choicesTh: Question['choices']['th'],
  choicesEn: Question['choices']['en'],
  answer: Question['answer'] = 0,
): Question => ({
  id,
  category,
  q: { th, en },
  choices: { th: choicesTh, en: choicesEn },
  answer,
  level: 'easy',
});

const PACK1: Question[] = [
  // Science
  Q(
    'sci-jupiter',
    'science',
    'ดาวเคราะห์ดวงใดใหญ่ที่สุดในระบบสุริยะ',
    'Which is the largest planet in the Solar System?',
    ['ดาวพฤหัสบดี', 'ดาวเสาร์', 'โลก', 'ดาวเนปจูน'],
    ['Jupiter', 'Saturn', 'Earth', 'Neptune'],
  ),
  Q(
    'sci-mars',
    'science',
    'ดาวเคราะห์ดวงใดได้ชื่อว่า "ดาวเคราะห์สีแดง"',
    'Which planet is known as the "Red Planet"?',
    ['ดาวอังคาร', 'ดาวศุกร์', 'ดาวพุธ', 'ดาวยูเรนัส'],
    ['Mars', 'Venus', 'Mercury', 'Uranus'],
  ),
  Q(
    'sci-mercury',
    'science',
    'ดาวเคราะห์ดวงใดอยู่ใกล้ดวงอาทิตย์ที่สุด',
    'Which planet is closest to the Sun?',
    ['ดาวพุธ', 'ดาวศุกร์', 'โลก', 'ดาวอังคาร'],
    ['Mercury', 'Venus', 'Earth', 'Mars'],
  ),
  Q(
    'sci-saturn',
    'science',
    'ดาวเคราะห์ดวงใดมีวงแหวนเด่นชัดที่สุด',
    'Which planet is famous for its bright rings?',
    ['ดาวเสาร์', 'ดาวอังคาร', 'ดาวพุธ', 'โลก'],
    ['Saturn', 'Mars', 'Mercury', 'Earth'],
  ),
  Q(
    'sci-boil',
    'science',
    'น้ำเดือดที่กี่องศาเซลเซียส (ที่ระดับน้ำทะเล)',
    'At what temperature does water boil at sea level?',
    ['100 °C', '90 °C', '120 °C', '80 °C'],
    ['100 °C', '90 °C', '120 °C', '80 °C'],
  ),
  Q(
    'sci-freeze',
    'science',
    'น้ำบริสุทธิ์กลายเป็นน้ำแข็งที่กี่องศาเซลเซียส',
    'At what temperature does pure water freeze?',
    ['0 °C', '10 °C', '-10 °C', '4 °C'],
    ['0 °C', '10 °C', '-10 °C', '4 °C'],
  ),
  Q(
    'sci-co2',
    'science',
    'พืชดูดก๊าซใดเข้าไปใช้สังเคราะห์ด้วยแสง',
    'Which gas do plants take in for photosynthesis?',
    ['คาร์บอนไดออกไซด์', 'ออกซิเจน', 'ไนโตรเจน', 'ฮีเลียม'],
    ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'],
  ),
  Q(
    'sci-h2o',
    'science',
    'H₂O คือสารใด',
    'What is H₂O?',
    ['น้ำ', 'เกลือ', 'น้ำตาล', 'ออกซิเจน'],
    ['Water', 'Salt', 'Sugar', 'Oxygen'],
  ),
  Q(
    'sci-heart',
    'science',
    'อวัยวะใดทำหน้าที่สูบฉีดเลือด',
    'Which organ pumps blood around the body?',
    ['หัวใจ', 'ปอด', 'ตับ', 'กระเพาะอาหาร'],
    ['Heart', 'Lungs', 'Liver', 'Stomach'],
  ),
  Q(
    'sci-femur',
    'science',
    'กระดูกชิ้นใดยาวที่สุดในร่างกายมนุษย์',
    'Which is the longest bone in the human body?',
    ['กระดูกต้นขา', 'กระดูกสันหลัง', 'กระดูกแขน', 'กระดูกซี่โครง'],
    ['Thigh bone (femur)', 'Spine', 'Arm bone', 'Rib'],
  ),
  Q(
    'sci-vitd',
    'science',
    'แสงแดดช่วยให้ร่างกายสร้างวิตามินใด',
    'Sunlight helps your body make which vitamin?',
    ['วิตามินดี', 'วิตามินซี', 'วิตามินเอ', 'วิตามินบี 12'],
    ['Vitamin D', 'Vitamin C', 'Vitamin A', 'Vitamin B12'],
  ),
  Q(
    'sci-green',
    'science',
    'ผสมสีน้ำเงินกับสีเหลืองได้สีอะไร',
    'Mixing blue and yellow paint makes which colour?',
    ['สีเขียว', 'สีม่วง', 'สีส้ม', 'สีน้ำตาล'],
    ['Green', 'Purple', 'Orange', 'Brown'],
  ),
  Q(
    'sci-rainbow',
    'science',
    'รุ้งกินน้ำแบบดั้งเดิมมีกี่สี',
    'How many colours are in a traditional rainbow?',
    ['7 สี', '5 สี', '6 สี', '9 สี'],
    ['7', '5', '6', '9'],
  ),

  // Nature & animals
  Q(
    'nat-spider',
    'nature',
    'แมงมุมมีขากี่ขา',
    'How many legs does a spider have?',
    ['8 ขา', '6 ขา', '10 ขา', '12 ขา'],
    ['8', '6', '10', '12'],
  ),
  Q(
    'nat-dolphin',
    'nature',
    'สัตว์ใดเป็นสัตว์เลี้ยงลูกด้วยนม',
    'Which of these is a mammal?',
    ['โลมา', 'ฉลาม', 'ปลาหมึกยักษ์', 'ปลาแซลมอน'],
    ['Dolphin', 'Shark', 'Octopus', 'Salmon'],
  ),
  Q(
    'nat-cheetah',
    'nature',
    'สัตว์บกชนิดใดวิ่งเร็วที่สุด',
    'What is the fastest land animal?',
    ['เสือชีตาห์', 'ม้า', 'สิงโต', 'จิงโจ้'],
    ['Cheetah', 'Horse', 'Lion', 'Kangaroo'],
  ),
  Q(
    'nat-camel',
    'nature',
    'สัตว์ใดได้ฉายาว่า "เรือแห่งทะเลทราย"',
    'Which animal is called the "ship of the desert"?',
    ['อูฐ', 'ม้า', 'ช้าง', 'แพะ'],
    ['Camel', 'Horse', 'Elephant', 'Goat'],
  ),
  Q(
    'nat-ostrich',
    'nature',
    'นกชนิดใดบินไม่ได้',
    'Which bird cannot fly?',
    ['นกกระจอกเทศ', 'นกอินทรี', 'นกกระจอก', 'นกแก้ว'],
    ['Ostrich', 'Eagle', 'Sparrow', 'Parrot'],
  ),
  Q(
    'nat-octopus',
    'nature',
    'สัตว์ทะเลชนิดใดมีหัวใจ 3 ดวง',
    'Which sea animal has three hearts?',
    ['ปลาหมึกยักษ์', 'ปลาวาฬ', 'ปลาดาว', 'ม้าน้ำ'],
    ['Octopus', 'Whale', 'Starfish', 'Seahorse'],
  ),
  Q(
    'nat-tadpole',
    'nature',
    'ลูกของกบเรียกว่าอะไร',
    'What is a baby frog called?',
    ['ลูกอ๊อด', 'ลูกน้ำ', 'ดักแด้', 'หนอน'],
    ['Tadpole', 'Larva', 'Pupa', 'Caterpillar'],
  ),
  Q(
    'nat-bees',
    'nature',
    'ผึ้งผลิตอะไร',
    'What do bees make?',
    ['น้ำผึ้ง', 'นม', 'ไหม', 'ยาง'],
    ['Honey', 'Milk', 'Silk', 'Rubber'],
  ),
  Q(
    'nat-kangaroo',
    'nature',
    'จิงโจ้เป็นสัตว์พื้นเมืองของประเทศใด',
    'Kangaroos are native to which country?',
    ['ออสเตรเลีย', 'แอฟริกาใต้', 'บราซิล', 'อินเดีย'],
    ['Australia', 'South Africa', 'Brazil', 'India'],
  ),
  Q(
    'nat-penguin',
    'nature',
    'ทวีปใดมีเพนกวินอาศัยอยู่มากที่สุด',
    'Which continent is home to the most penguins?',
    ['แอนตาร์กติกา', 'ยุโรป', 'อเมริกาเหนือ', 'เอเชีย'],
    ['Antarctica', 'Europe', 'North America', 'Asia'],
  ),
  Q(
    'nat-elephant',
    'nature',
    'สัตว์ประจำชาติของไทยคือสัตว์ใด',
    "What is Thailand's national animal?",
    ['ช้าง', 'เสือ', 'ไก่', 'ควาย'],
    ['Elephant', 'Tiger', 'Chicken', 'Water buffalo'],
  ),

  // World & geography
  Q(
    'geo-tokyo',
    'world',
    'เมืองหลวงของญี่ปุ่นคือเมืองใด',
    'What is the capital of Japan?',
    ['โตเกียว', 'เกียวโต', 'โอซากา', 'ซัปโปโร'],
    ['Tokyo', 'Kyoto', 'Osaka', 'Sapporo'],
  ),
  Q(
    'geo-pacific',
    'world',
    'มหาสมุทรใดใหญ่ที่สุดในโลก',
    'Which is the largest ocean?',
    ['แปซิฟิก', 'แอตแลนติก', 'อินเดีย', 'อาร์กติก'],
    ['Pacific', 'Atlantic', 'Indian', 'Arctic'],
  ),
  Q(
    'geo-continents',
    'world',
    'โลกมีทวีปทั้งหมดกี่ทวีป',
    'How many continents are there?',
    ['7', '5', '6', '8'],
    ['7', '5', '6', '8'],
  ),
  Q(
    'geo-everest',
    'world',
    'ภูเขาใดสูงที่สุดในโลก (วัดจากระดับน้ำทะเล)',
    'Which mountain is the highest above sea level?',
    ['เอเวอเรสต์', 'ฟูจิ', 'คิลิมันจาโร', 'มงบล็อง'],
    ['Everest', 'Fuji', 'Kilimanjaro', 'Mont Blanc'],
  ),
  Q(
    'geo-russia',
    'world',
    'ประเทศใดมีพื้นที่ใหญ่ที่สุดในโลก',
    'Which country has the largest area?',
    ['รัสเซีย', 'แคนาดา', 'จีน', 'สหรัฐอเมริกา'],
    ['Russia', 'Canada', 'China', 'United States'],
  ),
  Q(
    'geo-paris',
    'world',
    'หอไอเฟลตั้งอยู่ที่เมืองใด',
    'In which city is the Eiffel Tower?',
    ['ปารีส', 'ลอนดอน', 'โรม', 'เบอร์ลิน'],
    ['Paris', 'London', 'Rome', 'Berlin'],
  ),
  Q(
    'geo-sushi',
    'world',
    'ซูชิเป็นอาหารที่มีต้นกำเนิดจากประเทศใด',
    'Sushi comes from which country?',
    ['ญี่ปุ่น', 'จีน', 'เกาหลีใต้', 'เวียดนาม'],
    ['Japan', 'China', 'South Korea', 'Vietnam'],
  ),
  Q(
    'geo-mandarin',
    'world',
    'ภาษาใดมีผู้พูดเป็นภาษาแม่มากที่สุดในโลก',
    'Which language has the most native speakers?',
    ['จีนกลาง', 'อังกฤษ', 'สเปน', 'ฮินดี'],
    ['Mandarin Chinese', 'English', 'Spanish', 'Hindi'],
  ),
  Q(
    'geo-consonants',
    'world',
    'พยัญชนะไทยมีทั้งหมดกี่ตัว',
    'How many consonants are in the Thai alphabet?',
    ['44', '42', '46', '32'],
    ['44', '42', '46', '32'],
  ),
  Q(
    'geo-durian',
    'world',
    'ผลไม้ใดได้ฉายาว่า "ราชาแห่งผลไม้"',
    'Which fruit is nicknamed the "king of fruits"?',
    ['ทุเรียน', 'มังคุด', 'มะม่วง', 'สับปะรด'],
    ['Durian', 'Mangosteen', 'Mango', 'Pineapple'],
  ),
  Q(
    'geo-monalisa',
    'world',
    'ใครเป็นผู้วาดภาพโมนาลิซา',
    'Who painted the Mona Lisa?',
    ['เลโอนาร์โด ดา วินชี', 'ปีกัสโซ', 'แวนโก๊ะ', 'ไมเคิลแองเจโล'],
    ['Leonardo da Vinci', 'Picasso', 'Van Gogh', 'Michelangelo'],
  ),

  // Math & logic
  Q(
    'math-7x8',
    'math',
    '7 × 8 เท่ากับเท่าไร',
    'What is 7 × 8?',
    ['56', '54', '58', '64'],
    ['56', '54', '58', '64'],
  ),
  Q(
    'math-sqrt81',
    'math',
    'รากที่สองของ 81 คือเท่าไร',
    'What is the square root of 81?',
    ['9', '8', '7', '18'],
    ['9', '8', '7', '18'],
  ),
  Q(
    'math-hexagon',
    'math',
    'รูปหกเหลี่ยมมีกี่ด้าน',
    'How many sides does a hexagon have?',
    ['6', '5', '7', '8'],
    ['6', '5', '7', '8'],
  ),
  Q(
    'math-prime',
    'math',
    'จำนวนเฉพาะที่น้อยที่สุดคือเท่าไร',
    'What is the smallest prime number?',
    ['2', '1', '3', '0'],
    ['2', '1', '3', '0'],
  ),
  Q(
    'math-minutes',
    'math',
    '2 ชั่วโมงมีกี่นาที',
    'How many minutes are in 2 hours?',
    ['120', '100', '200', '90'],
    ['120', '100', '200', '90'],
  ),
  Q(
    'math-percent',
    'math',
    '15% ของ 200 เท่ากับเท่าไร',
    'What is 15% of 200?',
    ['30', '15', '20', '45'],
    ['30', '15', '20', '45'],
  ),
  Q(
    'math-order',
    'math',
    '12 + 15 × 2 เท่ากับเท่าไร',
    'What is 12 + 15 × 2?',
    ['54', '42', '39', '30'],
    ['54', '42', '39', '30'],
    1,
  ),
  Q(
    'math-leap',
    'math',
    'ปีอธิกสุรทิน (ปีที่มี 29 ก.พ.) มีกี่วัน',
    'How many days are in a leap year?',
    ['366', '365', '364', '360'],
    ['366', '365', '364', '360'],
  ),
  Q(
    'math-half',
    'math',
    'ครึ่งหนึ่งของ 3/4 คือเท่าไร',
    'What is half of 3/4?',
    ['3/8', '3/2', '1/4', '1/2'],
    ['3/8', '3/2', '1/4', '1/2'],
  ),
  Q(
    'math-angles',
    'math',
    'มุมภายในของรูปสามเหลี่ยมรวมกันได้กี่องศา',
    'The angles of a triangle add up to how many degrees?',
    ['180', '90', '360', '270'],
    ['180', '90', '360', '270'],
  ),

  // Everyday
  Q(
    'day-piano',
    'everyday',
    'เครื่องดนตรีใดมาตรฐานมี 88 คีย์',
    'Which instrument usually has 88 keys?',
    ['เปียโน', 'กีตาร์', 'ไวโอลิน', 'ขลุ่ย'],
    ['Piano', 'Guitar', 'Violin', 'Flute'],
  ),
  Q(
    'day-football',
    'everyday',
    'ฟุตบอลมีผู้เล่นในสนามฝั่งละกี่คน',
    'How many players does each football (soccer) team have on the pitch?',
    ['11', '9', '10', '12'],
    ['11', '9', '10', '12'],
  ),
  Q(
    'day-february',
    'everyday',
    'เดือนใดมี 28 วันในปีปกติ',
    'Which month has 28 days in a normal year?',
    ['กุมภาพันธ์', 'มกราคม', 'เมษายน', 'มิถุนายน'],
    ['February', 'January', 'April', 'June'],
  ),
  Q(
    'day-week',
    'everyday',
    'วันถัดจากวันพฤหัสบดีคือวันอะไร',
    'Which day comes after Thursday?',
    ['ศุกร์', 'พุธ', 'เสาร์', 'อังคาร'],
    ['Friday', 'Wednesday', 'Saturday', 'Tuesday'],
  ),
  Q(
    'day-traffic',
    'everyday',
    'ไฟจราจรสีใดหมายถึง "หยุด"',
    'Which traffic light colour means "stop"?',
    ['แดง', 'เขียว', 'เหลือง', 'น้ำเงิน'],
    ['Red', 'Green', 'Yellow', 'Blue'],
  ),
  Q(
    'day-compass',
    'everyday',
    'ถ้าหันหน้าไปทางทิศเหนือ ด้านขวามือคือทิศอะไร',
    'If you face north, which direction is on your right?',
    ['ตะวันออก', 'ตะวันตก', 'ใต้', 'เหนือ'],
    ['East', 'West', 'South', 'North'],
  ),
];

const split4 = (s: string) => s.split('|') as [string, string, string, string];
const fromRow = ([id, category, th, en, cth, cen]: Row): Question =>
  Q(id, category as QuestionCategory, th, en, split4(cth), split4(cen));

/** All questions: pack v1 + pack v2 (easy) and the deep pack. */
export const QUESTIONS: Question[] = [
  ...PACK1,
  ...PACK2.map(fromRow),
  ...DEEP.map((row) => ({ ...fromRow(row), level: 'deep' as const })),
];
