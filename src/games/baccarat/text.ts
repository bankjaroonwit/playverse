import type { Side } from './logic';

export const TEXT = {
  th: {
    howTo: 'บอทเป็นเจ้ามือ แจกไพ่ฝั่งเพลเยอร์กับแบงเกอร์ตามกติกาเอง คุณแค่ทายว่าฝั่งไหนแต้มใกล้ 9 กว่า หรือเสมอ · นับแต้ม ไม่ใช้เงิน',
    pays: 'เพลเยอร์ได้ 1 ต่อ 1 · แบงเกอร์ได้ 1 ต่อ 1 หักค่าต๋ง 5% · เสมอได้ 8 ต่อ 1 · ออกเสมอ คนลงเพลเยอร์หรือแบงเกอร์ได้แต้มคืน',
    round: (i: number, n: number) => `ตาที่ ${i}/${n}`,
    pickSide: 'ทุกคนเลือกฝั่ง',
    stake: (n: number) => `ลงตาละ ${n} แต้ม`,
    deal: 'แจกไพ่!',
    waiting: (n: number) => `รออีก ${n} คน`,
    side: { player: 'เพลเยอร์', banker: 'แบงเกอร์', tie: 'เสมอ' } satisfies Record<Side, string>,
    short: { player: 'P', banker: 'B', tie: 'T' } satisfies Record<Side, string>,
    natural: 'ไพ่ธรรมชาติ!',
    wins: (side: string) => `${side} ชนะ!`,
    tieWins: 'เสมอ!',
    pushed: 'ได้แต้มคืน',
    next: 'ตาต่อไป',
    finish: 'ดูผล',
    road: 'ผลย้อนหลัง',
    shuffled: 'สับไพ่ใหม่',
    dealer: '🤖 เจ้ามือบอท',
  },
  en: {
    howTo:
      'A bot deals both the Player and Banker hands by the fixed rules. Just bet which side ends closer to 9, or a tie. Points only, no money.',
    pays: 'Player pays 1:1 · Banker pays 1:1 less 5% commission · Tie pays 8:1 · On a tie, Player and Banker bets are returned',
    round: (i: number, n: number) => `Round ${i}/${n}`,
    pickSide: 'Everyone, pick a side',
    stake: (n: number) => `${n} points a round`,
    deal: 'Deal!',
    waiting: (n: number) => `Waiting for ${n}`,
    side: { player: 'Player', banker: 'Banker', tie: 'Tie' } satisfies Record<Side, string>,
    short: { player: 'P', banker: 'B', tie: 'T' } satisfies Record<Side, string>,
    natural: 'Natural!',
    wins: (side: string) => `${side} wins!`,
    tieWins: 'Tie!',
    pushed: 'Returned',
    next: 'Next round',
    finish: 'Results',
    road: 'Recent results',
    shuffled: 'New shoe',
    dealer: '🤖 Bot dealer',
  },
};

export type BacText = (typeof TEXT)['th'];
