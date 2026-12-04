import type { Hand, HandKind } from './logic';

const KIND_TH: Record<HandKind, string> = {
  pok: 'ป๊อก',
  tong: 'ตอง',
  straightFlush: 'สเตรทฟลัช',
  straight: 'เรียง',
  sian: 'เซียน',
  points: 'แต้ม',
};

const KIND_EN: Record<HandKind, string> = {
  pok: 'Pok',
  tong: 'Three of a kind',
  straightFlush: 'Straight flush',
  straight: 'Straight',
  sian: 'Three faces',
  points: 'points',
};

export const TEXT = {
  th: {
    howTo:
      'ทุกคนเล่นกับเจ้ามือ ได้ไพ่คนละ 2 ใบ แต้มคือหลักหน่วยของผลรวม (10 J Q K = 0) ได้ 8 หรือ 9 คือป๊อก! ไม่ป๊อกจั่วเพิ่มได้อีก 1 ใบ ดอกเดียวกันหรือคู่ได้ 2 เด้ง · นับแต้ม ไม่ใช้เงิน',
    round: (i: number, n: number) => `ตาที่ ${i}/${n}`,
    appDealer: 'แอป',
    dealerIs: (name: string) => `เจ้ามือ: ${name}`,
    secret: 'อย่าให้คนอื่นเห็นไพ่!',
    yourCards: 'ไพ่ของคุณ',
    dealerCards: 'ไพ่เจ้ามือ (คุณ)',
    draw: 'จั่ว',
    stay: 'ไม่จั่ว',
    pokNoDraw: 'ป๊อก! ไม่ต้องจั่ว รอเปิดไพ่',
    hideAndPass: 'ปิดไพ่ แล้วส่งต่อ',
    hide: 'ปิดไพ่',
    dealerPok: 'เจ้ามือป๊อก! เปิดไพ่ทันที',
    revealPok: 'เปิดป๊อก!',
    others: 'ไพ่ในมือของแต่ละคน',
    holding: (n: number) => `ถือ ${n} ใบ`,
    reveal: 'เปิดไพ่!',
    dealerThinking: 'เจ้ามือกำลังคิด…',
    dealerDrew: 'เจ้ามือจั่วเพิ่ม 1 ใบ',
    dealerStayed: 'เจ้ามือไม่จั่ว',
    vsDealer: 'เทียบกับเจ้ามือ',
    win: (n: number) => `ได้ +${n}`,
    lose: (n: number) => `เสีย ${n}`,
    tie: 'เสมอ',
    dealerNet: (n: number) => (n >= 0 ? `เจ้ามือได้ +${n}` : `เจ้ามือเสีย ${n}`),
    next: 'ตาต่อไป',
    finish: 'ดูผล',
    deng: (n: number) => `${n} เด้ง`,
    handName: (h: Hand) =>
      h.kind === 'pok' ? `ป๊อก ${h.points}` : h.kind === 'points' ? `${h.points} แต้ม` : KIND_TH[h.kind],
    kind: KIND_TH,
    rules: 'ลำดับไพ่: ป๊อก > ตอง (5 เด้ง) > สเตรทฟลัช (5 เด้ง) > เรียง (3 เด้ง) > เซียน JQK (3 เด้ง) > แต้ม',
  },
  en: {
    howTo:
      'Everyone plays the dealer. Two cards each; your score is the last digit of the sum (10 J Q K = 0). 8 or 9 is Pok! Otherwise you may draw one more. Same suit or a pair pays double. Points only, no money.',
    round: (i: number, n: number) => `Round ${i}/${n}`,
    appDealer: 'The app',
    dealerIs: (name: string) => `Dealer: ${name}`,
    secret: 'Don’t let anyone see your cards!',
    yourCards: 'Your cards',
    dealerCards: 'Dealer’s cards (you)',
    draw: 'Draw',
    stay: 'Stay',
    pokNoDraw: 'Pok! No draw — wait for the reveal',
    hideAndPass: 'Hide cards and pass',
    hide: 'Hide cards',
    dealerPok: 'The dealer has Pok! Reveal now',
    revealPok: 'Reveal Pok!',
    others: 'Cards each player holds',
    holding: (n: number) => `${n} cards`,
    reveal: 'Reveal!',
    dealerThinking: 'The dealer is thinking…',
    dealerDrew: 'The dealer draws one more',
    dealerStayed: 'The dealer stays',
    vsDealer: 'Against the dealer',
    win: (n: number) => `+${n}`,
    lose: (n: number) => `${n}`,
    tie: 'Tie',
    dealerNet: (n: number) => (n >= 0 ? `Dealer +${n}` : `Dealer ${n}`),
    next: 'Next round',
    finish: 'Results',
    deng: (n: number) => `×${n}`,
    handName: (h: Hand) =>
      h.kind === 'pok' ? `Pok ${h.points}` : h.kind === 'points' ? `${h.points} points` : KIND_EN[h.kind],
    kind: KIND_EN,
    rules:
      'Ranking: Pok > Three of a kind (×5) > Straight flush (×5) > Straight (×3) > Three faces (×3) > points',
  },
};

export type PokText = (typeof TEXT)['th'];
