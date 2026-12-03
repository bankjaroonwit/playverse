import type { Item } from './logic';

export const TEXT = {
  th: {
    howTo:
      'เลือกประตูทีละขั้น มีกับดักซ่อนอยู่ 1 บาน! ผ่านได้แต้มสะสม จะเก็บแต้มหยุดเลยหรือเสี่ยงต่อก็ได้ เลือกผิดครั้งเดียวแต้มที่สะสมหายหมด',
    run: (name: string) => `ตาของ ${name}`,
    round: (i: number, n: number) => `รอบ ${i}/${n}`,
    step: (i: number) => `ขั้นที่ ${i}`,
    pot: 'แต้มสะสม',
    banked: 'เก็บแล้ว',
    pick: 'เลือกประตู 1 บาน',
    pickCursed: 'มีกับดัก 2 บาน! เลือก 1 บาน',
    safe: (n: number) => `รอด! +${n}`,
    bust: 'กับดัก!! แต้มสะสมหายหมด',
    shielded: '🛡️ โล่ช่วยไว้! ไปต่อได้',
    goOn: 'เสี่ยงต่อ!',
    bank: (n: number) => `เก็บ ${n} แต้ม`,
    bankLocked: 'โหมดโลภ: เก็บได้ทุก 3 ขั้น',
    top: 'ถึงยอดแล้ว! เก็บแต้มอัตโนมัติ',
    runOver: (n: number) => (n > 0 ? `จบตา ได้ ${n} แต้ม` : 'จบตา ไม่ได้แต้ม'),
    next: 'ต่อไป',
    finish: 'ดูผล',
    torchHint: '🔦 ไฟฉายส่องให้: ประตูที่มีแสงปลอดภัย',
    haveShield: '🛡️ มีโล่ 1 อัน',
    item: {
      torch: '🔦 ได้ไฟฉาย! ขั้นหน้าเห็นประตูปลอดภัย 1 บาน',
      shield: '🛡️ ได้โล่! กันกับดักได้ 1 ครั้ง',
      coins: '💰 เจอเหรียญ +25',
    } as Record<Item, string>,
  },
  en: {
    howTo:
      'Pick a door at each step — one hides a trap! Safe picks grow your pot. Bank it or push your luck: one wrong choice loses it all.',
    run: (name: string) => `${name}’s run`,
    round: (i: number, n: number) => `Round ${i}/${n}`,
    step: (i: number) => `Step ${i}`,
    pot: 'Pot',
    banked: 'Banked',
    pick: 'Pick a door',
    pickCursed: 'Two traps! Pick one door',
    safe: (n: number) => `Safe! +${n}`,
    bust: 'TRAP!! Your pot is gone',
    shielded: '🛡️ The shield saved you!',
    goOn: 'Keep going!',
    bank: (n: number) => `Bank ${n}`,
    bankLocked: 'Greedy: bank every 3 steps',
    top: 'You reached the top! Banked automatically',
    runOver: (n: number) => (n > 0 ? `Run over: +${n}` : 'Run over: nothing banked'),
    next: 'Next',
    finish: 'See results',
    torchHint: '🔦 Your torch lights up a safe door',
    haveShield: '🛡️ Shield ready',
    item: {
      torch: '🔦 Torch! Next step shows a safe door',
      shield: '🛡️ Shield! Survive one trap',
      coins: '💰 Coins +25',
    } as Record<Item, string>,
  },
} as const;

/** A different look for each step so runs feel like a journey. */
export const SCENES = [
  { door: '🚪', trap: '🕳️', bg: '#fff6e9' },
  { door: '📦', trap: '🐍', bg: '#eaf6ff' },
  { door: '🎁', trap: '🧨', bg: '#fdeaff' },
  { door: '🪣', trap: '🦂', bg: '#eafff1' },
  { door: '🗿', trap: '👻', bg: '#f1ecff' },
];
export const ITEM_EMOJI: Record<Item, string> = { torch: '🔦', shield: '🛡️', coins: '💰' };
