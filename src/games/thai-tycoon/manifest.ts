import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });
const onOff = [opt('on', 'เปิด', 'On'), opt('off', 'ปิด', 'Off')];

export const thaiTycoon: GameManifest = {
  id: 'thai-tycoon',
  emoji: '🏯',
  name: { th: 'เศรษฐีเมืองไทย', en: 'Thai Tycoon' },
  description: {
    th: 'ทอยเต๋าเดินรอบประเทศไทย ซื้อจังหวัด สร้างเรือนไทยจนเป็นแลนด์มาร์ค ซื้อที่ต่อจากคู่แข่ง ต่อราคาด้วยการรัวนิ้วแข่ง ลุ้นหวย จับเซียมซี และรอฤดูท่องเที่ยว ครอง 3 ภาคหรือมีแลนด์มาร์ค 3 แห่งชนะทันที เล่นแนวนอน',
    en: 'Roll round Thailand: buy provinces, build Thai houses up to landmarks, take squares over from rivals, haggle by tapping, play the lottery, draw fortune sticks and ride the tourist seasons. Three whole regions or three landmarks win at once. Landscape.',
  },
  category: 'party',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 6 },
  },
  orientations: ['landscape'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: [
        opt('10', '10 รอบ', '10 rounds'),
        opt('15', '15 รอบ', '15 rounds'),
        opt('20', '20 รอบ', '20 rounds'),
      ],
      default: '15',
    },
    {
      id: 'cpus',
      label: { th: 'จำนวนคอม (เล่นคนเดียว)', en: 'Computers (solo)' },
      options: [opt('2', '2 ตัว', '2'), opt('1', '1 ตัว', '1'), opt('3', '3 ตัว', '3')],
      default: '2',
    },
    { id: 'chars', label: { th: 'ตัวละครมีสกิล', en: 'Character skills' }, options: onOff, default: 'on' },
    {
      id: 'haggle',
      label: { th: 'ต่อราคา (รัวนิ้วแข่ง)', en: 'Haggling (tap duel)' },
      options: onOff,
      default: 'on',
    },
    { id: 'lottery', label: { th: 'หวยงวดนี้', en: 'Lottery' }, options: onOff, default: 'on' },
    { id: 'seasons', label: { th: 'ฤดูท่องเที่ยว', en: 'Tourist seasons' }, options: onOff, default: 'on' },
  ],
  modifiers: [
    {
      id: 'songkran',
      name: { th: 'สงกรานต์', en: 'Songkran' },
      description: {
        th: 'ทุก 5 รอบ น้ำสาดทั่วกระดาน ทุกคนไถลไปข้างหน้า 1–3 ช่อง',
        en: 'Every 5 rounds a water fight slides everyone forward 1–3.',
      },
    },
    {
      id: 'angpao',
      name: { th: 'ตรุษจีน', en: 'Chinese New Year' },
      description: {
        th: 'ทุก 6 รอบ แจกอั่งเปาทุกคน คนที่จนสุดได้มากกว่า',
        en: 'Every 6 rounds everyone gets an ang pao, the poorest the most.',
      },
    },
    {
      id: 'loykratong',
      name: { th: 'ลอยกระทง', en: 'Loy Krathong' },
      description: {
        th: 'ทุก 4 รอบ ขอพร สุ่มคนหนึ่งได้ ฿1,000',
        en: 'Every 4 rounds a wish comes true: someone gets ฿1,000.',
      },
    },
    {
      id: 'merit',
      name: { th: 'กองทำบุญ', en: 'Merit pot' },
      description: {
        th: 'ภาษีกับค่าปรับไปกองที่วัด ใครตกช่องทำบุญได้ไปทั้งหมด',
        en: 'Taxes and fines pile up at the temple; land there to take it all.',
      },
    },
  ],
  sessionLengthSec: [300, 1800],
  load: () => import('./index'),
};
