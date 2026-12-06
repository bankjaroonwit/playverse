import type { Action, Category, Street } from './logic';

export const TEXT = {
  th: {
    howTo: 'Texas Hold’em ใช้ชิปสมมติ',
    howToSub: 'ไพ่ในมือ 2 ใบ + ไพ่กลาง 5 ใบ เลือก 5 ใบที่ดีที่สุด กดค้างที่ไพ่เพื่อแอบดู อย่าให้ใครเห็น!',
    bot: (n: number) => `บอท ${n}`,
    hand: (h: number, n: number) => `ตาที่ ${h}/${n}`,
    blinds: (sb: number, bb: number) => `บลายด์ ${sb}/${bb}`,
    street: {
      preflop: 'ก่อนเปิดไพ่',
      flop: 'เปิด 3 ใบ',
      turn: 'ใบที่ 4',
      river: 'ใบสุดท้าย',
      showdown: 'เปิดไพ่',
    } as Record<Street, string>,
    pot: 'กองกลาง',
    yourTurn: (name: string) => `ตาของ ${name}`,
    secret: 'ไพ่ยังคว่ำอยู่ กดค้างที่ไพ่เพื่อดู อย่าให้ใครเห็น!',
    passTo: 'ส่งมือถือให้',
    ready: 'พร้อมแล้ว',
    holdToPeek: '👆 กดค้างเพื่อดูไพ่',
    thinking: (name: string) => `${name} กำลังคิด…`,
    fold: 'หมอบ',
    check: 'ผ่าน',
    call: (n: number) => `ตาม ${n}`,
    raise: 'เพิ่ม',
    minRaise: (n: number) => `ขั้นต่ำ ${n}`,
    halfPot: '½ กอง',
    fullPot: 'เต็มกอง',
    allIn: 'หมดตัว!',
    action: (a: Action | undefined, toCall?: number) => {
      if (!a) return '';
      switch (a.type) {
        case 'fold':
          return 'หมอบ';
        case 'check':
          return 'ผ่าน';
        case 'call':
          return toCall ? `ตาม` : 'ตาม';
        case 'raise':
          return `เพิ่มเป็น ${a.to}`;
        default:
          return 'หมดตัว!';
      }
    },
    folded: 'หมอบแล้ว',
    allInTag: 'หมดตัว',
    out: 'หมดชิป',
    dealerTag: 'D',
    category: {
      high: 'ไพ่สูง',
      pair: 'หนึ่งคู่',
      twoPair: 'สองคู่',
      trips: 'ตอง',
      straight: 'สเตรท',
      flush: 'ฟลัช',
      fullHouse: 'ฟูลเฮาส์',
      quads: 'โฟร์การ์ด',
      straightFlush: 'สเตรทฟลัช',
    } as Record<Category, string>,
    wins: (name: string, n: number) => `${name} ได้ ${n}`,
    everyoneFolded: (name: string) => `ทุกคนหมอบ ${name} ได้กองกลาง`,
    sidePot: 'กองย่อย',
    mainPot: 'กองหลัก',
    win: 'ชนะ!',
    nextHand: 'ตาต่อไป',
    results: 'ดูผล',
    chips: (n: number) => `${n} ชิป`,
    yourHand: 'ไพ่ของคุณ',
    bestNow: (c: string) => `ตอนนี้: ${c}`,
  },
  en: {
    howTo: 'Texas Hold’em for play chips',
    howToSub:
      'Two cards in hand + five on the table: make the best five. Hold your cards to peek, keep them secret!',
    bot: (n: number) => `Bot ${n}`,
    hand: (h: number, n: number) => `Hand ${h}/${n}`,
    blinds: (sb: number, bb: number) => `Blinds ${sb}/${bb}`,
    street: {
      preflop: 'Pre-flop',
      flop: 'Flop',
      turn: 'Turn',
      river: 'River',
      showdown: 'Showdown',
    } as Record<Street, string>,
    pot: 'Pot',
    yourTurn: (name: string) => `${name}'s turn`,
    secret: 'Your cards stay face down: hold them to peek, keep them hidden!',
    passTo: 'Pass the phone to',
    ready: 'Ready',
    holdToPeek: '👆 Hold to see your cards',
    thinking: (name: string) => `${name} is thinking…`,
    fold: 'Fold',
    check: 'Check',
    call: (n: number) => `Call ${n}`,
    raise: 'Raise',
    minRaise: (n: number) => `Min ${n}`,
    halfPot: '½ pot',
    fullPot: 'Pot',
    allIn: 'All in!',
    action: (a: Action | undefined) => {
      if (!a) return '';
      switch (a.type) {
        case 'fold':
          return 'Fold';
        case 'check':
          return 'Check';
        case 'call':
          return 'Call';
        case 'raise':
          return `Raise to ${a.to}`;
        default:
          return 'All in!';
      }
    },
    folded: 'Folded',
    allInTag: 'All in',
    out: 'Out',
    dealerTag: 'D',
    category: {
      high: 'High card',
      pair: 'Pair',
      twoPair: 'Two pair',
      trips: 'Three of a kind',
      straight: 'Straight',
      flush: 'Flush',
      fullHouse: 'Full house',
      quads: 'Four of a kind',
      straightFlush: 'Straight flush',
    } as Record<Category, string>,
    wins: (name: string, n: number) => `${name} wins ${n}`,
    everyoneFolded: (name: string) => `Everyone folded: ${name} takes the pot`,
    sidePot: 'Side pot',
    mainPot: 'Main pot',
    win: 'WIN!',
    nextHand: 'Next hand',
    results: 'See results',
    chips: (n: number) => `${n} chips`,
    yourHand: 'Your hand',
    bestNow: (c: string) => `Now: ${c}`,
  },
};
