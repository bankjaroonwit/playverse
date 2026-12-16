import type { Rating } from './logic';

const th = {
  howTo: 'ดูเวลาเป้าหมาย แล้วกดหยุดนาฬิกาให้ตรงที่สุด นาฬิกาอาจหายไปกลางทาง ต้องนับในใจ!',
  target: 'เป้าหมาย',
  newTarget: 'เป้าเปลี่ยน!',
  stop: 'หยุด!',
  stopped: 'หยุดแล้ว',
  ready: 'เตรียม…',
  hidden: 'นับในใจ!',
  round: (i: number, n: number) => `รอบ ${i}/${n}`,
  pts: 'แต้ม',
  combo: (n: number) => `คอมโบ ×${n}`,
  late: 'ไม่ได้กด!',
  off: 'คลาด',
  ratings: {
    perfect: 'เป๊ะ!',
    great: 'ดีมาก!',
    good: 'ดี',
    ok: 'พอใช้',
    miss: 'พลาด',
  } as Record<Rating, string>,
  levels: { easy: 'ง่าย', normal: 'กลาง', hard: 'ยาก' },
  closest: 'ใกล้สุด!',
  final: 'สรุปผล',
  total: 'รวม',
  best: 'คลาดน้อยสุด',
  perfects: 'เป๊ะ',
};

const en: typeof th = {
  howTo: 'Read the target, then stop the clock right on it. The clock may vanish: count in your head!',
  target: 'Target',
  newTarget: 'Target changed!',
  stop: 'STOP!',
  stopped: 'Stopped',
  ready: 'Ready…',
  hidden: 'Count it!',
  round: (i: number, n: number) => `Round ${i}/${n}`,
  pts: 'pts',
  combo: (n: number) => `Combo ×${n}`,
  late: 'No stop!',
  off: 'off',
  ratings: { perfect: 'DEAD ON!', great: 'Great!', good: 'Good', ok: 'OK', miss: 'Miss' },
  levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  closest: 'Closest!',
  final: 'Results',
  total: 'Total',
  best: 'Closest stop',
  perfects: 'Dead on',
};

export const TEXT = { th, en } as const;
