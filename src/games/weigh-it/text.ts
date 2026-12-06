import type { Level, RoundType } from './logic';

export const TEXT = {
  th: {
    howTo: 'ชั่งให้ได้น้ำหนักเป๊ะตามเป้า!',
    howToSub: 'เทของ วางผลไม้ หรือใส่ลูกตุ้มบนตาชั่งสองแขน ใครใกล้เป้าที่สุดได้แต้มมากสุด',
    round: (r: number, n: number) => `รอบ ${r}/${n}`,
    kind: { pour: 'เทให้พอดี', items: 'วางของ', balance: 'ตาชั่งสองแขน' } as Record<RoundType, string>,
    kindIcon: { pour: '🫙', items: '🍎', balance: '⚖️' } as Record<RoundType, string>,
    kindHow: (k: RoundType, material: string) =>
      k === 'pour'
        ? `กดค้างเพื่อเท${material} ยิ่งค้างนานยิ่งไหลแรง ของที่ลอยอยู่กลางอากาศยังตกลงมาหลังปล่อยนิ้วนะ!`
        : k === 'items'
          ? 'แตะผลไม้และผักวางบนตาชั่ง แต่ละชิ้นหนักไม่เท่ากันและไม่บอกน้ำหนัก'
          : 'ใส่ลูกตุ้มทางขวาจนคานตั้งตรง ให้หนักเท่ากล่องปริศนาทางซ้าย',
    target: 'เป้า',
    boxLabel: 'กล่องหนัก',
    matchBox: 'ให้เท่ากล่อง ?',
    boxWas: 'กล่องหนัก',
    seconds: (s: number) => `${s} วินาที`,
    blindNote: 'ตาชั่งจะดับหลังเริ่ม',
    start: '▶ เริ่ม!',
    hold: '👇 กดค้างเพื่อเท',
    done: 'เสร็จ',
    remove: 'เอาออก',
    weighing: 'กำลังชั่ง…',
    perfect: '🎯 เป๊ะ!',
    over: (d: number) => `เกินไป ${d} ก.`,
    under: (d: number) => `ขาดไป ${d} ก.`,
    off: (d: number) => `ห่าง ${d} ก.`,
    best: '🏆 ใกล้สุด +2',
    total: 'รวม',
    nextPlayer: (name: string) => `ต่อไป: ${name}`,
    summary: 'สรุปรอบ',
    nextRound: 'รอบต่อไป',
    results: 'ดูผลรวม',
    timesLeft: (n: number) => `(${n})`,
    movesLeft: (n: number) => `ขยับลูกตุ้มได้อีก ${n} ครั้ง`,
    levelRule: (k: RoundType, l: Level) => {
      const parts: string[] = [];
      if (k === 'pour') {
        if (l.presses !== null) parts.push(`เทได้ ${l.presses} ครั้ง`);
        if (l.glug > 0) parts.push('กดทีไรไหลพรวดทุกที');
      }
      if (k === 'items' && l.removals !== null)
        parts.push(l.removals ? `เอาออกได้ ${l.removals} ครั้ง` : 'วางแล้วห้ามเอาออก!');
      if (k === 'balance') {
        if (l.moves !== null) parts.push(`ขยับลูกตุ้มได้ ${l.moves} ครั้ง`);
        if (l.deadZone > 0) parts.push('คานฝืด ต่างกันนิดเดียวคานไม่ขยับ');
      }
      if (k !== 'balance' && !l.lcd) parts.push(l.notch ? 'ไม่มีตัวเลข ดูเข็มเทียบขีดเขียว' : 'ไม่มีตัวเลขและขีดเป้า');
      return parts.join(' · ');
    },
  },
  en: {
    howTo: 'Hit the target weight exactly!',
    howToSub: 'Pour, pile on fruit or load a balance. Closest to the target scores the most.',
    round: (r: number, n: number) => `Round ${r}/${n}`,
    kind: { pour: 'Pour it right', items: 'Pile it on', balance: 'Balance it' } as Record<RoundType, string>,
    kindIcon: { pour: '🫙', items: '🍎', balance: '⚖️' } as Record<RoundType, string>,
    kindHow: (k: RoundType, material: string) =>
      k === 'pour'
        ? `Hold to pour the ${material}; the longer you hold, the faster it flows. Grains still in the air land after you let go!`
        : k === 'items'
          ? 'Tap fruit and veg to put them on the scale. Each weighs something different, and nothing is labelled.'
          : 'Add weights on the right until the beam is level with the mystery box.',
    target: 'Target',
    boxLabel: 'Box weighs',
    matchBox: 'Match the box ?',
    boxWas: 'Box weighed',
    seconds: (s: number) => `${s} seconds`,
    blindNote: 'the scale goes dark after you start',
    start: '▶ Start!',
    hold: '👇 Hold to pour',
    done: 'Done',
    remove: 'Remove',
    weighing: 'Weighing…',
    perfect: '🎯 Perfect!',
    over: (d: number) => `${d} g over`,
    under: (d: number) => `${d} g short`,
    off: (d: number) => `off by ${d} g`,
    best: '🏆 closest +2',
    total: 'Total',
    nextPlayer: (name: string) => `Next: ${name}`,
    summary: 'Round summary',
    nextRound: 'Next round',
    results: 'See results',
    timesLeft: (n: number) => `(${n})`,
    movesLeft: (n: number) => `${n} weight moves left`,
    levelRule: (k: RoundType, l: Level) => {
      const parts: string[] = [];
      if (k === 'pour') {
        if (l.presses !== null) parts.push(`${l.presses} pours only`);
        if (l.glug > 0) parts.push('every pour starts with a glug');
      }
      if (k === 'items' && l.removals !== null)
        parts.push(l.removals ? `${l.removals} take-backs` : 'no take-backs!');
      if (k === 'balance') {
        if (l.moves !== null) parts.push(`${l.moves} weight moves`);
        if (l.deadZone > 0) parts.push('a sticky beam hides small differences');
      }
      if (k !== 'balance' && !l.lcd)
        parts.push(
          l.notch ? 'no numbers: watch the needle and the green mark' : 'no numbers, no target mark',
        );
      return parts.join(' · ');
    },
  },
};
