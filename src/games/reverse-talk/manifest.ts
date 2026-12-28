import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const reverseTalk: GameManifest = {
  id: 'reverse-talk',
  emoji: '⏪',
  name: { th: 'พูดกลับหลัง', en: 'Backwards Talk' },
  description: {
    th: 'คนหนึ่งพูดคำลับใส่มือถือ แล้วมือถือเล่นเสียงกลับหลังให้เพื่อนทายว่าคำอะไร ฟังน้อยครั้งยิ่งได้แต้มเยอะ คนพูดชัดก็ได้แต้มด้วย มีคำกว่า 200 คำ ต้องอนุญาตให้ใช้ไมค์ เสียงอยู่ในเครื่องนี้เท่านั้น เล่นได้ 2–8 คน',
    en: 'One player says a secret word into the phone, and the phone plays it backwards for the others to guess. Fewer listens, more points. Over 200 words. Needs the microphone; recordings never leave this phone. 2–8 players.',
  },
  category: 'party',
  modes: { passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  sessionLengthSec: [120, 1500],
  settings: [
    {
      id: 'words',
      label: { th: 'หมวดคำ', en: 'Words' },
      options: [
        opt('mix', 'รวมทุกหมวด', 'Everything'),
        opt('games', 'เกม', 'Games'),
        opt('heroes', 'หนังและการ์ตูน', 'Films & cartoons'),
        opt('food', 'ของกิน', 'Food'),
        opt('animals', 'สัตว์', 'Animals'),
        opt('places', 'สถานที่', 'Places'),
        opt('things', 'สิ่งของ', 'Things'),
      ],
      default: 'mix',
    },
    {
      id: 'rounds',
      label: { th: 'พูดคนละกี่คำ', en: 'Words each' },
      options: [opt('1', '1 คำ', '1'), opt('2', '2 คำ', '2'), opt('3', '3 คำ', '3')],
      default: '2',
    },
    {
      id: 'time',
      label: { th: 'เวลาทาย', en: 'Guessing time' },
      options: [opt('30', '30 วินาที', '30 s'), opt('60', '60 วินาที', '60 s'), opt('90', '90 วินาที', '90 s')],
      default: '60',
    },
  ],
  modifiers: [
    {
      id: 'once',
      name: { th: 'ฟังครั้งเดียว', en: 'One listen' },
      description: { th: 'เล่นเสียงได้แค่ครั้งเดียว ห้ามฟังซ้ำ', en: 'The clip plays once. No repeats.' },
    },
    {
      id: 'warp',
      name: { th: 'เสียงเพี้ยน', en: 'Warped voice' },
      description: {
        th: 'เสียงกลับหลังกลายเป็นกระรอกจิ๋วหรือยักษ์ทุ้มแบบสุ่ม',
        en: 'The backwards voice turns into a chipmunk or a giant, at random.',
      },
    },
    {
      id: 'cave',
      name: { th: 'ถ้ำก้อง', en: 'Echo cave' },
      description: { th: 'เสียงก้องซ้อนกันเหมือนอยู่ในถ้ำ', en: 'The clip echoes as if in a cave.' },
    },
    {
      id: 'phrase',
      name: { th: 'พูดทั้งประโยค', en: 'Whole phrases' },
      description: {
        th: 'ไม่ใช่คำเดียวแล้ว ต้องพูดและทายทั้งประโยค',
        en: 'No single words: say and guess whole phrases.',
      },
    },
  ],
  load: () => import('./index'),
};
