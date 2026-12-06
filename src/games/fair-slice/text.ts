import type { RoundType } from './logic';

const pct = (n: number) => n.toFixed(1);

export const TEXT = {
  th: {
    howTo: 'ตัดครั้งเดียว ให้ได้ 2 ชิ้นเท่ากันเป๊ะ!',
    howToSub: 'ลากนิ้วเป็นเส้นตรงผ่านของบนเขียง ชิ้นไหนใหญ่กว่ากันเห็นกันชัด ๆ ใครแบ่งเท่าสุดชนะ',
    round: (r: number, n: number) => `รอบ ${r}/${n}`,
    goal: (k: RoundType, split: number) =>
      k === 'quarters'
        ? '4 ชิ้นเท่ากัน'
        : k === 'toppings' && split === 50
          ? '50 | 50 + หน้าเท่ากัน'
          : `${split} | ${100 - split}`,
    how: (k: RoundType) =>
      k === 'quarters'
        ? 'ตัด 2 ครั้ง ให้ได้ 4 ชิ้นเท่ากันทุกชิ้น เส้นแรกจะค้างไว้ให้ดู'
        : k === 'toppings'
          ? 'แบ่งพิซซ่าครึ่งหนึ่ง และเปปเปอโรนีสองฝั่งต้องเท่ากันด้วย ต่างกันชิ้นละ -3 แต้ม'
          : 'ลากนิ้วเป็นเส้นตรงครั้งเดียว ไม่มีตัวช่วย ไม่มีแก้ตัว!',
    seconds: (s: number) => `${s} วินาที`,
    spinNote: 'ของหมุนอยู่',
    ghostNote: 'ของหายไปหลัง 1.5 วิ',
    start: '▶ เริ่ม!',
    swipe: '🔪 ลากนิ้วเพื่อตัด',
    cutCount: (done: number, need: number) => `🔪 ตัดแล้ว ${done}/${need}`,
    noCut: 'ไม่ได้ตัด!',
    perfect: '🎯 เท่ากันเป๊ะ!',
    split: (a: number, b: number) => `${pct(a)} | ${pct(b)}`,
    quarterOff: (e: number) => `เพี้ยน ${pct(e)}%`,
    toppings: (a: number, b: number) => `หน้า ${a} | ${b}`,
    best: '🏆 เป๊ะสุด +2',
    total: 'รวม',
    nextPlayer: (name: string) => `ต่อไป: ${name}`,
    summary: 'สรุปรอบ',
    nextRound: 'รอบต่อไป',
    results: 'ดูผลรวม',
  },
  en: {
    howTo: 'One cut, two perfectly equal pieces!',
    howToSub: 'Swipe a straight line through the food on the board. Fairest slice wins.',
    round: (r: number, n: number) => `Round ${r}/${n}`,
    goal: (k: RoundType, split: number) =>
      k === 'quarters'
        ? '4 equal pieces'
        : k === 'toppings' && split === 50
          ? '50 | 50 + fair toppings'
          : `${split} | ${100 - split}`,
    how: (k: RoundType) =>
      k === 'quarters'
        ? 'Two cuts, four equal pieces. Your first cut stays on screen.'
        : k === 'toppings'
          ? 'Halve the pizza and share the pepperoni equally too: -3 points per topping off.'
          : 'One straight swipe. No guides, no do-overs!',
    seconds: (s: number) => `${s} seconds`,
    spinNote: 'it keeps spinning',
    ghostNote: 'it vanishes after 1.5 s',
    start: '▶ Start!',
    swipe: '🔪 Swipe to cut',
    cutCount: (done: number, need: number) => `🔪 Cuts ${done}/${need}`,
    noCut: 'No cut!',
    perfect: '🎯 Perfectly fair!',
    split: (a: number, b: number) => `${pct(a)} | ${pct(b)}`,
    quarterOff: (e: number) => `${pct(e)}% off`,
    toppings: (a: number, b: number) => `toppings ${a} | ${b}`,
    best: '🏆 fairest +2',
    total: 'Total',
    nextPlayer: (name: string) => `Next: ${name}`,
    summary: 'Round summary',
    nextRound: 'Next round',
    results: 'See results',
  },
};
