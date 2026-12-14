export const TEXT = {
  th: {
    soloHowTo: 'เปิดช่องที่ไม่มีระเบิดให้หมด ตัวเลขบอกว่ารอบช่องนั้นมีระเบิดกี่ลูก กดค้างหรือใช้ปุ่ม 🚩 เพื่อปักธง',
    howTo: 'ผลัดกันเปิดตาละ 1 ช่อง ยิ่งเปิดได้เยอะยิ่งได้แต้ม เหยียบระเบิดตกรอบและแต้มหายครึ่ง',
    turnOf: (name: string) => `ตาของ ${name}`,
    mines: (n: number) => `💣 ${n}`,
    flagMode: '🚩 ปักธง',
    digMode: '⛏️ เปิดช่อง',
    boom: 'ตูม! 💥',
    out: (name: string) => `${name} เหยียบระเบิด ตกรอบ!`,
    cleared: 'เคลียร์กระดาน! 🎉',
    lastStanding: (name: string) => `${name} รอดคนสุดท้าย!`,
    gained: (n: number) => `+${n}`,
    firstSafe: 'แตะครั้งแรกปลอดภัยเสมอ',
    knockedOut: 'ตกรอบ! 💀',
  },
  en: {
    soloHowTo:
      'Open every cell without a mine. A number tells how many mines touch it. Long-press or use 🚩 to flag.',
    howTo:
      'Take turns opening one cell. The more it opens, the more you score. Hit a mine and you are out, losing half your points.',
    turnOf: (name: string) => `${name}’s turn`,
    mines: (n: number) => `💣 ${n}`,
    flagMode: '🚩 Flag',
    digMode: '⛏️ Dig',
    boom: 'Boom! 💥',
    out: (name: string) => `${name} hit a mine and is out!`,
    cleared: 'Board cleared! 🎉',
    lastStanding: (name: string) => `${name} is the last one standing!`,
    gained: (n: number) => `+${n}`,
    firstSafe: 'The first tap is always safe',
    knockedOut: 'Out! 💀',
  },
} as const;
