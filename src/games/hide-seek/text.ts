import type { ItemKind, Theme } from './logic';

export const TEXT = {
  th: {
    howTo:
      'ผลัดกันซ่อนของในฉากให้เพื่อนหา! ลากของไปแอบหลังร้าน กล่อง หรือคนเดิน (ต้องเห็นบางส่วน) แล้วส่งมือถือให้คนถัดไปหาให้เจอก่อนหมดเวลา หาไวได้แต้มเยอะ ซ่อนเนียนก็ได้แต้ม',
    item: {
      duck: 'เป็ดยาง',
      key: 'กุญแจ',
      cat: 'แมวเหมียว',
      slipper: 'รองเท้าแตะ',
      sock: 'ถุงเท้า',
    } satisfies Record<ItemKind, string>,
    theme: { market: 'ตลาดนัดกลางคืน', room: 'ห้องนอนรก ๆ' } satisfies Record<Theme, string>,
    turn: (i: number, n: number) => `ตาที่ ${i}/${n}`,
    passHide: 'ส่งมือถือให้คนซ่อน',
    hideSecret: (seeker: string) => `อย่าให้ ${seeker} แอบดูนะ!`,
    readyHide: 'พร้อมซ่อน',
    hideTitle: (item: string, seeker: string) => `ซ่อน${item}ให้ ${seeker} หา`,
    hideHint: 'ลากไปแอบหลังของ หรือวางปนกับของสีคล้าย ๆ · มีของปลอมสีอื่นช่วยพรางให้',
    rotate: 'หมุน',
    recolor: 'สี',
    decoyHint: 'มีของหน้าตาเหมือนกันแต่สีอื่นปนอยู่ หาให้ตรงสีในกรอบมุมซ้ายบน! แตะผิดเสีย 3 วินาที',
    hideHere: 'ซ่อนตรงนี้!',
    visible: (pct: number) => `มองเห็น ${pct}%`,
    tooHidden: 'ซ่อนมิดเกินไป ต้องเห็นบางส่วน',
    passSeek: 'ส่งมือถือให้คนหา',
    seekMessage: (item: string, sec: number) => `หา${item}ให้เจอใน ${sec} วินาที · ระวังของปลอมสีอื่น!`,
    readySeek: 'เริ่มหา!',
    find: (item: string) => `หา${item}!`,
    miss: '−3 วิ',
    found: (name: string) => `${name} หาเจอ!`,
    notFound: 'หมดเวลา! หาไม่เจอ',
    hiddenBy: (name: string) => `${name} ซ่อนไว้ตรงนี้`,
    plus: (name: string, n: number) => `${name} +${n}`,
    next: 'ตาต่อไป',
    results: 'ดูผล',
    seconds: (s: number) => `${s} วิ`,
  },
  en: {
    howTo:
      'Take turns hiding an item in the scene for a friend to find! Drag it behind stalls, boxes or people (some must still show), then pass the phone. Find it fast for big points, or hide it well to score.',
    item: { duck: 'rubber duck', key: 'key', cat: 'cat', slipper: 'slipper', sock: 'sock' } satisfies Record<
      ItemKind,
      string
    >,
    theme: { market: 'Night market', room: 'Messy bedroom' } satisfies Record<Theme, string>,
    turn: (i: number, n: number) => `Turn ${i}/${n}`,
    passHide: 'Pass the phone to the hider',
    hideSecret: (seeker: string) => `Don't let ${seeker} peek!`,
    readyHide: 'Ready to hide',
    hideTitle: (item: string, seeker: string) => `Hide the ${item} for ${seeker}`,
    hideHint: 'Tuck it behind things or among lookalike colours · fakes in other colours help hide it',
    rotate: 'Turn',
    recolor: 'Colour',
    decoyHint:
      'Fakes in other colours are mixed in: find the one matching the colour top left! A wrong tap costs 3 s',
    hideHere: 'Hide it here!',
    visible: (pct: number) => `${pct}% showing`,
    tooHidden: 'Too hidden: some of it must show',
    passSeek: 'Pass the phone to the seeker',
    seekMessage: (item: string, sec: number) =>
      `Find the ${item} in ${sec} seconds · watch out for fakes in other colours!`,
    readySeek: 'Start looking!',
    find: (item: string) => `Find the ${item}!`,
    miss: '−3 s',
    found: (name: string) => `${name} found it!`,
    notFound: 'Time’s up! Not found',
    hiddenBy: (name: string) => `${name} hid it here`,
    plus: (name: string, n: number) => `${name} +${n}`,
    next: 'Next turn',
    results: 'Results',
    seconds: (s: number) => `${s} s`,
  },
};

export type HideText = (typeof TEXT)['th'];
