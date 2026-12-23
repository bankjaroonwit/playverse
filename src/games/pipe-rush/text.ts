import type { EventKind } from './logic';

export const TEXT = {
  th: {
    howTo: 'แตะท่อเพื่อหมุน ต่อจากก๊อกลงไปให้ถึงอ่าง\nท่อยิ่งยาวยิ่งได้แต้ม · ⭐ +50\nน้ำถึงอ่าง แต้มด่านนั้น ×2',
    stage: (n: number, of: number) => `ด่าน ${n}/${of}`,
    waterIn: 'น้ำมาใน',
    rush: 'เปิดสุด',
    drained: 'ถึงอ่างแล้ว!',
    leak: 'น้ำรั่ว!',
    doubled: 'แต้ม ×2',
    kept: 'ได้แต้มเท่าที่ไหล',
    tiles: (n: number) => `ท่อยาว ${n} ช่อง`,
    first: 'ถึงก่อน +100',
    waiting: 'รอเพื่อนก่อนนะ…',
    crossed: 'น้ำตัดกัน!',
    tap: (n: number) => `ท่อช่องที่ ${n}`,
    warn: { quake: 'แผ่นดินจะไหว!', dark: 'ไฟจะดับ!', surge: 'น้ำแรงกำลังมา!' } as Record<EventKind, string>,
  },
  en: {
    howTo:
      'Tap pipes to turn them and link the tap to the tub\nLonger pipes score more · ⭐ +50\nReach the tub: stage points ×2',
    stage: (n: number, of: number) => `Stage ${n}/${of}`,
    waterIn: 'Water in',
    rush: 'Full blast',
    drained: 'Tub filled!',
    leak: 'It leaks!',
    doubled: 'Points ×2',
    kept: 'You keep what flowed',
    tiles: (n: number) => `${n} pipes long`,
    first: 'First! +100',
    waiting: 'Waiting for the other tub…',
    crossed: 'Crossed!',
    tap: (n: number) => `Pipe ${n}`,
    warn: { quake: 'Quake coming!', dark: 'Lights going out!', surge: 'Surge coming!' } as Record<
      EventKind,
      string
    >,
  },
};
export type Text = (typeof TEXT)['th'];
export const WARN_ICON: Record<EventKind, string> = { quake: '🌋', dark: '💡', surge: '🌊' };
