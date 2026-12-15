import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const snakesLadders: GameManifest = {
  id: 'snakes-ladders',
  emoji: '🐍',
  name: { th: 'บันไดงูป่วน', en: 'Snakes & Ladders Chaos' },
  description: {
    th: 'ทอยเต๋าแข่งกันไปให้ถึงเส้นชัย ขึ้นบันไดพุ่งขึ้น เจองูไหลลง มีช่องพิเศษ สลับที่ จรวด กับดัก โล่ และกล่องสุ่ม เล่นคนเดียวสู้คอม หรือผลัดกันทอยกับเพื่อนสูงสุด 6 คน',
    en: 'Roll and race to the finish: ladders carry you up, snakes slide you down, and special squares swap, launch, trap, shield or surprise you. Play the computer or up to 6 friends.',
  },
  category: 'party',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    passAndPlay: { minPlayers: 2, maxPlayers: 6 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  settings: [
    {
      id: 'size',
      label: { th: 'ขนาดกระดาน', en: 'Board' },
      options: [opt('100', '100 ช่อง', '100 squares'), opt('64', '64 ช่อง (เกมสั้น)', '64 squares (short game)')],
      default: '100',
    },
    {
      id: 'board',
      label: { th: 'งูกับบันได', en: 'Snakes and ladders' },
      options: [
        opt('random', 'สุ่มใหม่ทุกเกม', 'New every game'),
        opt('classic', 'แบบเดิมทุกเกม', 'Same every game'),
      ],
      default: 'random',
    },
    {
      id: 'specials',
      label: { th: 'ช่องพิเศษ', en: 'Special squares' },
      options: [opt('on', 'เปิด', 'On'), opt('off', 'ปิด', 'Off')],
      default: 'on',
    },
    {
      id: 'cpus',
      label: { th: 'จำนวนคอม (เล่นคนเดียว)', en: 'Computers (solo)' },
      options: [opt('1', '1 ตัว', '1'), opt('2', '2 ตัว', '2'), opt('3', '3 ตัว', '3')],
      default: '1',
    },
  ],
  modifiers: [
    {
      id: 'slither',
      name: { th: 'งูเลื้อย', en: 'Slithering snakes' },
      description: {
        th: 'ทุก 3 รอบ งูตัวหนึ่งเลื้อยไปอยู่ที่ใหม่',
        en: 'Every 3 rounds a snake slithers somewhere new.',
      },
    },
    {
      id: 'doubleDice',
      name: { th: 'เต๋าคู่', en: 'Double dice' },
      description: {
        th: 'ทอยเต๋า 2 ลูก เดินไวขึ้นเท่าตัว ออกเลขเดียวกันได้ทอยอีก',
        en: 'Roll two dice: twice the pace. Doubles roll again.',
      },
    },
    {
      id: 'wind',
      name: { th: 'พายุพัด', en: 'Gusts' },
      description: {
        th: 'ทุก 3 รอบ ลมพัดทุกคนถอยหลัง 2 ช่อง',
        en: 'Every 3 rounds a gust blows everyone back 2.',
      },
    },
    {
      id: 'bump',
      name: { th: 'ชนเด้ง', en: 'Bump' },
      description: {
        th: 'เดินตกช่องที่มีคนอยู่ คนเดิมเด้งถอยหลัง 3 ช่อง',
        en: 'Land on someone and they get knocked back 3.',
      },
    },
  ],
  sessionLengthSec: [120, 900],
  load: () => import('./index'),
};
