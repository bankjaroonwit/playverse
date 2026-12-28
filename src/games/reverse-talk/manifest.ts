import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const reverseTalk: GameManifest = {
  id: 'reverse-talk',
  emoji: '⏪',
  name: { th: 'พูดกลับหลัง', en: 'Backwards Talk' },
  description: {
    th: 'พูดคำลับปกติ 1 ครั้ง ฟังเสียงตัวเองย้อนกลับ แล้วพูดเลียนเสียงย้อนนั้น เกมจะย้อนเสียงเลียนของเราให้เพื่อนทายว่าคำอะไร ยิ่งเลียนเหมือนยิ่งทายง่าย มีคำกว่า 200 คำ ต้องอนุญาตให้ใช้ไมค์ เสียงอยู่ในเครื่องนี้เท่านั้น เล่นได้ 2–8 คน',
    en: 'Say a secret word, hear yourself backwards, then copy that backwards sound. The game turns your copy around and the others guess the word. Over 200 words. Needs the microphone; recordings never leave this phone. 2–8 players.',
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
      description: {
        th: 'ทั้งคนเลียนเสียงและคนทาย ฟังได้แค่คนละครั้ง ห้ามฟังซ้ำ',
        en: 'One listen for the copier and one for the guessers. No repeats.',
      },
    },
    {
      id: 'warp',
      name: { th: 'เสียงเพี้ยน', en: 'Warped voice' },
      description: {
        th: 'เสียงที่ให้ทายกลายเป็นกระรอกจิ๋วหรือยักษ์ทุ้มแบบสุ่ม',
        en: 'The clip to guess turns into a chipmunk or a giant, at random.',
      },
    },
    {
      id: 'cave',
      name: { th: 'ถ้ำก้อง', en: 'Echo cave' },
      description: { th: 'เสียงที่ให้ทายก้องซ้อนกันเหมือนอยู่ในถ้ำ', en: 'The clip echoes as if in a cave.' },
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
