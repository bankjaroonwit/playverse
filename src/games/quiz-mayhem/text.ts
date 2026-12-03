export const TEXT = {
  th: {
    ready: 'เตรียมตัว!',
    rules: (n: number, s: number) => `${n} ข้อ · ข้อละ ${s} วินาที · ตอบถูกและเร็วได้คะแนนมาก`,
    question: (i: number, n: number) => `ข้อ ${i}/${n}`,
    locked: 'ล็อกคำตอบแล้ว',
    timeUp: 'หมดเวลา',
    hidden: '🙈 คำถามหายไปแล้ว!',
    double: '✨ ข้อสุดท้าย คะแนน x2',
    points: (p: number) => (p > 0 ? `+${p}` : '0'),
    total: 'รวม',
  },
  en: {
    ready: 'Get ready!',
    rules: (n: number, s: number) => `${n} questions · ${s} s each · fast correct answers score more`,
    question: (i: number, n: number) => `Q ${i}/${n}`,
    locked: 'Answer locked',
    timeUp: "Time's up",
    hidden: '🙈 The question vanished!',
    double: '✨ Final question: double points',
    points: (p: number) => (p > 0 ? `+${p}` : '0'),
    total: 'Total',
  },
} as const;

/** Answer slots: colour + shape, so colour is never the only cue. */
export const SLOTS = [
  { color: '#e63946', shape: '▲' },
  { color: '#1d6fe0', shape: '◆' },
  { color: '#e08a00', shape: '●' },
  { color: '#2a9d55', shape: '■' },
] as const;
