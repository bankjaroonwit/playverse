/** UI strings for Reaction Rush (Thai primary, English secondary). */
export const TEXT = {
  th: {
    howTo: 'แตะทันทีที่จอเป็นสีเขียว',
    decoyHint: 'ระวังสีส้ม — ตัวหลอก!',
    wait: 'รอ…',
    go: 'แตะ!',
    decoy: '?',
    falseStart: 'ออกตัวก่อน!',
    miss: 'ช้าไป!',
    round: (i: number, n: number) => `รอบ ${i}/${n}`,
    fastest: 'เร็วสุด!',
    penalty: (ms: number) => `+${ms} ms`,
    average: 'เฉลี่ย',
  },
  en: {
    howTo: 'Tap the moment it turns green',
    decoyHint: 'Careful — orange is a fake!',
    wait: 'Wait…',
    go: 'TAP!',
    decoy: '?',
    falseStart: 'Too soon!',
    miss: 'Too slow!',
    round: (i: number, n: number) => `Round ${i}/${n}`,
    fastest: 'Fastest!',
    penalty: (ms: number) => `+${ms} ms`,
    average: 'avg',
  },
} as const;
