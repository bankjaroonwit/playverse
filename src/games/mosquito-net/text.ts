import type { Loss } from './sim';

export const TEXT = {
  th: {
    howTo:
      'ลากนิ้ววาดมุ้งให้ลูกแมว ได้เส้นเดียวจนกว่าจะปล่อย\nปล่อยนิ้วแล้วมุ้งจะมีน้ำหนักและร่วงลง\nกันยุงให้ได้ 8 วินาที!\nใช้เชือกน้อย ได้ดาวเยอะ',
    stage: (n: number, of: number) => `ด่าน ${n}/${of}`,
    draw: 'วาดมุ้งให้ลูกแมว ✏️',
    empty: 'เชือกหมดแล้ว ปล่อยนิ้วได้เลย',
    hold: 'อดทนไว้!',
    hint: 'ใบ้',
    retry: 'วาดใหม่',
    loss: {
      bitten: 'โดนยุงกัด!',
      prick: 'โดนหนาม!',
      splash: 'ตกน้ำ!',
      fell: 'ร่วงหายไปแล้ว!',
    } as Record<Loss, string>,
    safe: 'หลับสบาย!',
    timeUp: 'หมดเวลา!',
    rope: (n: string) => `ใช้เชือก ${n} เมตร`,
    tries: (n: number) => `วาดไป ${n} ครั้ง`,
    best: (n: number) => `กันได้นานสุด ${n} วินาที`,
    first: 'กันได้ก่อน +100',
    waiting: 'รอเพื่อนก่อนนะ…',
  },
  en: {
    howTo:
      'Draw a net for the kitten in one stroke.\nLift your finger and it turns heavy and drops.\nKeep the mosquitoes out for 8 seconds!\nLess rope, more stars',
    stage: (n: number, of: number) => `Level ${n}/${of}`,
    draw: 'Draw a net for the kitten ✏️',
    empty: 'Out of rope: let go',
    hold: 'Hold on!',
    hint: 'Hint',
    retry: 'Redraw',
    loss: {
      bitten: 'Bitten!',
      prick: 'Ouch, spikes!',
      splash: 'Splash!',
      fell: 'Gone!',
    } as Record<Loss, string>,
    safe: 'Sweet dreams!',
    timeUp: 'Time’s up!',
    rope: (n: string) => `${n} m of rope`,
    tries: (n: number) => `${n} ${n === 1 ? 'try' : 'tries'}`,
    best: (n: number) => `Held out ${n} s at best`,
    first: 'First! +100',
    waiting: 'Waiting for the other kitten…',
  },
};
export type Text = (typeof TEXT)['th'];
