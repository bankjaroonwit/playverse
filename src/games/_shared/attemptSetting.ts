// Kept apart from AttemptRunner so manifests (always loaded) don't pull the runner UI into the main bundle.
/** Shared attempts setting for manifests. */
export const ATTEMPTS_SETTING = {
  id: 'attempts',
  label: { th: 'เล่นคนละกี่ครั้ง (นับครั้งที่ดีที่สุด)', en: 'Runs each (best counts)' },
  options: ['1', '2', '3'].map((v) => ({ value: v, label: { th: `${v} ครั้ง`, en: v } })),
  default: '1',
};
