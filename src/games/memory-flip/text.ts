export const TEXT = {
  th: {
    howTo: 'เปิดการ์ดทีละ 2 ใบ ถ้าตรงกันได้แต้มและเปิดต่อได้ ถ้าไม่ตรงก็ส่งตาให้คนถัดไป',
    soloHowTo: 'เปิดการ์ดทีละ 2 ใบ หาคู่ให้ครบ เปิดผิดน้อยยิ่งได้แต้มเยอะ',
    turnOf: (name: string) => `ตาของ ${name}`,
    pairs: (a: number, b: number) => `คู่ ${a}/${b}`,
    peek: 'จำให้ดี!',
    shuffled: '🌀 การ์ดสลับที่!',
    bomb: '💣 คู่ระเบิด! −100',
    streak: (n: number) => `ติดกัน ${n} คู่! 🔥`,
    misses: (n: number) => `เปิดผิด ${n}`,
  },
  en: {
    howTo: 'Flip two cards. A match scores and you go again; a miss passes the turn.',
    soloHowTo: 'Flip two cards at a time and find every pair. Fewer misses, more points.',
    turnOf: (name: string) => `${name}’s turn`,
    pairs: (a: number, b: number) => `Pairs ${a}/${b}`,
    peek: 'Memorise!',
    shuffled: '🌀 Cards shuffled!',
    bomb: '💣 Bomb pair! −100',
    streak: (n: number) => `${n} in a row! 🔥`,
    misses: (n: number) => `Misses ${n}`,
  },
} as const;
