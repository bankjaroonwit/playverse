import type { Density, Pick, PickLine, TimeOfDay } from './logic';

export const TEXT = {
  th: {
    pick: (k: Pick, l: PickLine) =>
      k === 'under'
        ? `ต่ำกว่า ${l.low}`
        : k === 'over'
          ? `มากกว่า ${l.high}`
          : k === 'range'
            ? `${l.low + 1}–${l.high - 1}`
            : `เป๊ะ ${l.low} หรือ ${l.high}`,
    won: 'ชนะ!',
    lost: 'ตกรอบ',
    noPick: 'ไม่ได้เลือก',
    winningBox: (label: string) => `ช่องที่ออก: ${label}`,
    howTo: 'ทายว่ารถจะผ่านเส้นเขียวกี่คัน!',
    howToSub: 'ดูกล้องวงจรปิดสักครู่ แอบเลือก 1 ใน 4 ช่อง แล้วลุ้นตัวนับไปด้วยกัน',
    round: (r: number, n: number) => `รอบ ${r}/${n}`,
    preview: 'ดูสภาพถนนก่อน',
    previewIn: (s: number) => `ดูก่อน ${s}`,
    secretMsg: 'แอบเลือกช่อง อย่าให้ใครเห็น!',
    yourGuess: (name: string) => `${name} คิดว่ายอดจะออกช่องไหน?`,
    within: (s: number) => `ใน ${s} วินาที`,
    police: '🚓 รถตำรวจนับ 3 คัน',
    readyTitle: 'วางมือถือไว้กลางวง',
    readySub: 'ทุกคนดูพร้อมกัน ตัวนับจะเริ่มทันทีที่กด',
    start: '▶ เริ่มนับ!',
    lastSeconds: 'วินาทีสุดท้าย!',
    timeUp: 'หมดเวลา! รถผ่านทั้งหมด',
    pts: (p: number) => `+${p}`,
    total: 'แต้มรวม',
    nextRound: 'รอบต่อไป',
    results: 'ดูผลรวม',
    blind: 'ตัวนับถูกซ่อน! นับเองนะ',
    density: { light: 'โล่ง', normal: 'ปานกลาง', heavy: 'หนาแน่น' } as Record<Density, string>,
    traffic: 'การจราจร',
    tod: { day: '☀️ กลางวัน', dusk: '🌇 พลบค่ำ', night: '🌙 กลางคืน', rain: '🌧️ ฝนตก' } as Record<
      TimeOfDay,
      string
    >,
  },
  en: {
    pick: (k: Pick, l: PickLine) =>
      k === 'under'
        ? `Under ${l.low}`
        : k === 'over'
          ? `Over ${l.high}`
          : k === 'range'
            ? `${l.low + 1}–${l.high - 1}`
            : `Exact ${l.low}/${l.high}`,
    won: 'Won!',
    lost: 'Out',
    noPick: 'No pick',
    winningBox: (label: string) => `Winning box: ${label}`,
    howTo: 'Guess how many vehicles cross the green line!',
    howToSub:
      'Watch the traffic cam for a moment, secretly pick one of four boxes, then follow the counter together.',
    round: (r: number, n: number) => `Round ${r}/${n}`,
    preview: 'Check the traffic',
    previewIn: (s: number) => `Preview ${s}`,
    secretMsg: 'Pick your box in secret!',
    yourGuess: (name: string) => `${name}, which box?`,
    within: (s: number) => `in ${s} seconds`,
    police: '🚓 Police cars count as 3',
    readyTitle: 'Put the phone in the middle',
    readySub: 'Everyone watches together; the counter starts when you tap.',
    start: '▶ Start counting!',
    lastSeconds: 'Final seconds!',
    timeUp: "Time's up! Vehicles counted",
    pts: (p: number) => `+${p}`,
    total: 'Total',
    nextRound: 'Next round',
    results: 'See results',
    blind: 'Counter hidden! Count it yourself',
    density: { light: 'Light', normal: 'Normal', heavy: 'Heavy' } as Record<Density, string>,
    traffic: 'Traffic',
    tod: { day: '☀️ Day', dusk: '🌇 Dusk', night: '🌙 Night', rain: '🌧️ Rain' } as Record<TimeOfDay, string>,
  },
};
