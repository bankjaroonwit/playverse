import type { GameManifest } from '@/core/game/contract';

const opt = (v: string, th: string, en: string) => ({ value: v, label: { th, en } });

export const whodunit: GameManifest = {
  id: 'whodunit',
  emoji: '🕵️',
  name: { th: 'ใครคือคนร้าย', en: 'Whodunit' },
  description: {
    th: 'ผู้ต้องสงสัย 12 คน คนร้ายมีคนเดียว! อ่านคำใบ้ กากบาทคนที่ไม่ใช่ แล้วชี้ตัวให้ถูก ยิ่งใช้คำใบ้น้อยยิ่งได้แต้มเยอะ แต่ชี้ผิดได้ศูนย์ เล่นคนเดียว ผลัดกันไขคดี 2–8 คน หรือแย่งกันชี้ตัวบนจอเดียว 2–4 คน',
    en: 'Twelve suspects, one culprit! Read the clues, cross out who it cannot be and make your accusation. Fewer clues pay more, but a wrong accusation pays nothing. Solo, pass & play for 2–8, or race to accuse on one screen for 2–4.',
  },
  category: 'brain',
  modes: {
    solo: { minPlayers: 1, maxPlayers: 1 },
    sameScreen: { minPlayers: 2, maxPlayers: 4 },
    passAndPlay: { minPlayers: 2, maxPlayers: 8 },
  },
  orientations: ['portrait'],
  input: { minTouchPoints: 1 },
  engine: 'dom',
  assets: { locales: ['th', 'en'] },
  hudScores: false,
  sessionLengthSec: [90, 1200],
  settings: [
    {
      id: 'cases',
      label: { th: 'จำนวนคดี', en: 'Cases' },
      options: [opt('3', '3 คดี', '3 cases'), opt('5', '5 คดี', '5 cases'), opt('10', '10 คดี', '10 cases')],
      default: '3',
    },
    {
      id: 'time',
      label: { th: 'เวลาต่อคดี', en: 'Time per case' },
      options: [opt('45', '45 วินาที', '45 s'), opt('60', '60 วินาที', '60 s'), opt('90', '90 วินาที', '90 s')],
      default: '60',
    },
  ],
  modifiers: [
    {
      id: 'liar',
      name: { th: 'พยานโกหก', en: 'Lying witness' },
      description: {
        th: 'มีคำใบ้โกหกปนมา 1 ข้อ (เริ่มมาเห็นคำใบ้ 3 ข้อ)',
        en: 'Exactly one of the six clues is a lie (you start with three clues).',
      },
    },
    {
      id: 'disguise',
      name: { th: 'ปลอมตัว', en: 'Disguise' },
      description: {
        th: 'คนร้ายใส่หรือถอดหมวก/แว่นหลังก่อเหตุ คำใบ้เรื่องหมวกกับแว่นจึงเชื่อไม่ได้',
        en: 'The culprit put on or took off a hat or glasses, so clues about those cannot be trusted.',
      },
    },
    {
      id: 'blur',
      name: { th: 'ภาพเบลอ', en: 'Blurry photo' },
      description: {
        th: 'หน้าทุกคนเบลอ กดค้างที่หน้าเพื่อส่องทีละคน',
        en: 'Every face is blurred. Hold a face to look at it, one at a time.',
      },
    },
    {
      id: 'rush',
      name: { th: 'เวลาน้อย', en: 'Short on time' },
      description: { th: 'เวลาไขคดีเหลือครึ่งเดียว', en: 'Only half the time for each case.' },
    },
  ],
  load: () => import('./index'),
};
