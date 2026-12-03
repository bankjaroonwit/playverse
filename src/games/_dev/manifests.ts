import type { GameManifest } from '@/core/game/contract';

/**
 * Developer test fixtures (Stage 1). They exercise the platform and are excluded from
 * production builds by the registry. They are NOT part of the 20-game library.
 */
const base = {
  category: 'weird',
  input: { minTouchPoints: 1 },
  engine: 'canvas2d',
  assets: { locales: ['th', 'en'] },
  sessionLengthSec: [15, 60],
  dev: true,
} satisfies Partial<GameManifest>;

const durationSetting = {
  id: 'duration',
  label: { th: 'เวลา', en: 'Duration' },
  options: [
    { value: '15', label: { th: '15 วินาที', en: '15 s' } },
    { value: '30', label: { th: '30 วินาที', en: '30 s' } },
    { value: '60', label: { th: '60 วินาที', en: '60 s' } },
  ],
  default: '30',
};

export const lifecycleLab: GameManifest = {
  ...base,
  id: 'lifecycle-lab',
  emoji: '🫧',
  name: { th: 'แล็บทดสอบระบบ', en: 'Lifecycle Lab' },
  description: {
    th: 'เกมทดสอบสำหรับนักพัฒนา: แตะฟองให้แตกก่อนหมดเวลา ใช้ตรวจการโหลด หยุด เล่นต่อ เริ่มใหม่ และออกจากเกม',
    en: 'Developer test: pop bubbles before time runs out. Checks load, pause, resume, restart and exit.',
  },
  modes: { solo: { minPlayers: 1, maxPlayers: 1 } },
  orientations: ['portrait', 'landscape'],
  settings: [durationSetting],
  load: () => import('./lifecycle-lab'),
};

export const landscapeProbe: GameManifest = {
  ...base,
  id: 'landscape-probe',
  emoji: '↔️',
  name: { th: 'ทดสอบแนวนอน', en: 'Landscape Probe' },
  description: {
    th: 'เกมทดสอบเดียวกับแล็บ แต่รองรับเฉพาะแนวนอน ใช้ตรวจหน้า "กรุณาหมุนจอ"',
    en: 'Same as the lab but landscape-only, to check the rotate prompt.',
  },
  modes: { solo: { minPlayers: 1, maxPlayers: 1 } },
  orientations: ['landscape'],
  settings: [durationSetting],
  load: () => import('./lifecycle-lab'),
};

let brokenAttempts = 0;

export const brokenProbe: GameManifest = {
  ...base,
  id: 'broken-probe',
  emoji: '💔',
  name: { th: 'ทดสอบโหลดพัง', en: 'Broken Probe' },
  description: {
    th: 'จำลองการโหลดเกมไม่สำเร็จในครั้งแรก แล้วสำเร็จเมื่อกดลองใหม่ ใช้ตรวจหน้าข้อผิดพลาด',
    en: 'The first download fails and the retry succeeds, to check the error and retry screen.',
  },
  modes: { solo: { minPlayers: 1, maxPlayers: 1 } },
  orientations: ['portrait', 'landscape'],
  settings: [durationSetting],
  load: () =>
    brokenAttempts++ % 2 === 0
      ? Promise.reject(new Error('Simulated chunk load failure'))
      : import('./lifecycle-lab'),
};

export const zoneRace: GameManifest = {
  ...base,
  id: 'zone-race',
  emoji: '🏁',
  engine: 'dom',
  name: { th: 'ทดสอบจอเดียว', en: 'Zone Race' },
  description: {
    th: 'เกมทดสอบโหมดจอเดียวพร้อมกัน: แต่ละคนแตะในโซนของตัวเอง ใครครบก่อนชนะ ใช้ตรวจโซนและการแตะหลายนิ้ว',
    en: 'Same-screen test: tap inside your own zone, first to the target wins. Checks zones and multi-touch.',
  },
  input: { minTouchPoints: 2 },
  modes: { sameScreen: { minPlayers: 2, maxPlayers: 4 } },
  orientations: ['portrait', 'landscape'],
  sessionLengthSec: [10, 40],
  settings: [
    {
      id: 'target',
      label: { th: 'แตะให้ครบ', en: 'Target' },
      options: ['10', '15', '30'].map((v) => ({ value: v, label: { th: `${v} ครั้ง`, en: `${v} taps` } })),
      default: '15',
    },
  ],
  load: () => import('./zone-race'),
};

export const turnTapper: GameManifest = {
  ...base,
  id: 'turn-tapper',
  emoji: '👉',
  engine: 'dom',
  name: { th: 'ทดสอบผลัดตา', en: 'Turn Tapper' },
  description: {
    th: 'เกมทดสอบโหมดผลัดกันเล่น: ส่งมือถือต่อกัน แต่ละคนแตะให้ได้มากที่สุดใน 5 วินาที ใช้ตรวจหน้าส่งมือถือและลำดับตา',
    en: 'Pass & play test: pass the phone, tap as much as you can in 5 seconds. Checks handoff and turn order.',
  },
  modes: { passAndPlay: { minPlayers: 2, maxPlayers: 8 } },
  orientations: ['portrait', 'landscape'],
  sessionLengthSec: [20, 120],
  settings: [
    {
      id: 'rounds',
      label: { th: 'จำนวนรอบ', en: 'Rounds' },
      options: ['1', '2', '3'].map((v) => ({ value: v, label: { th: `${v} รอบ`, en: `${v}` } })),
      default: '1',
    },
  ],
  load: () => import('./turn-tapper'),
};

export const devManifests = [lifecycleLab, zoneRace, turnTapper, landscapeProbe, brokenProbe];
