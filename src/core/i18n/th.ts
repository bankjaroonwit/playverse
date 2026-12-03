/**
 * Thai dictionary — the source of truth for the dictionary shape (D-002: Thai is primary).
 * Values are strings or functions (for interpolation). English must match this shape.
 */
export const th = {
  common: {
    appName: 'PLAYVERSE',
    tagline: 'มือถือเครื่องเดียว · เล่นกันทั้งแก๊ง · วุ่นสุดขีด',
    play: 'เล่นเลย',
    back: 'กลับ',
    retry: 'ลองใหม่',
    loading: 'กำลังโหลด…',
    comingInStage: (stage: number) => `ฟีเจอร์นี้จะมาใน Stage ${stage}`,
    players: (min: number, max: number) => (min === max ? `${min} คน` : `${min}–${max} คน`),
    minutes: (min: number, max: number) => `${min}–${max} นาที`,
    devOnly: 'เฉพาะนักพัฒนา',
  },
  nav: {
    home: 'หน้าแรก',
    library: 'เกมทั้งหมด',
    tournament: 'ทัวร์นาเมนต์',
    profiles: 'ผู้เล่น',
    settings: 'ตั้งค่า',
  },
  category: {
    chaos: 'ฟิสิกส์ป่วน',
    party: 'ปาร์ตี้',
    skill: 'รีเฟล็กซ์',
    brain: 'ลับสมอง',
    weird: 'แปลกสุ่ม',
  },
  mode: {
    solo: 'เล่นคนเดียว',
    passAndPlay: 'ผลัดกันเล่น',
    sameScreen: 'จอเดียวพร้อมกัน',
    hybrid: 'ผสม',
  },
  orientation: {
    portrait: 'แนวตั้ง',
    landscape: 'แนวนอน',
  },
  home: {
    quickPlay: 'เล่นด่วน',
    quickPlayHint: 'สุ่มเกมที่เข้ากับแก๊งของคุณ',
    randomGame: 'สุ่มเกม',
    featured: 'เกมแนะนำ',
    partyGames: 'เกมปาร์ตี้',
    trending: 'กำลังฮิต',
    recent: 'เล่นล่าสุด',
    dailyChallenge: 'ภารกิจประจำวัน',
    noGamesYet: 'ยังไม่มีเกมจริงในเวอร์ชันนี้ — เกมแรกจะมาใน Stage 3',
  },
  library: {
    title: 'เกมทั้งหมด',
    all: 'ทั้งหมด',
    empty: 'ไม่มีเกมในหมวดนี้',
  },
  details: {
    modes: 'โหมดที่รองรับ',
    orientations: 'แนวจอ',
    length: 'ความยาว',
    notFound: 'ไม่พบเกมนี้',
  },
  setup: {
    title: 'ตั้งค่าผู้เล่น',
  },
  configure: {
    title: 'ตั้งค่าเกม',
  },
  play: {
    getReady: 'เตรียมตัว!',
    go: 'ลุย!',
    paused: 'หยุดชั่วคราว',
    resume: 'เล่นต่อ',
    restart: 'เริ่มใหม่',
    exit: 'ออกจากเกม',
    pause: 'หยุดเกม',
    rotateTitle: 'กรุณาหมุนจอ',
    rotateBody: (o: string) => `เกมนี้เล่นใน${o}`,
    loadError: 'โหลดเกมไม่สำเร็จ',
    runtimeError: 'เกมเกิดข้อผิดพลาด',
    score: 'คะแนน',
    time: 'เวลา',
  },
  results: {
    title: 'ผลการแข่งขัน',
    winner: (name: string) => `${name} ชนะ!`,
    rematch: 'เล่นอีกรอบ',
    toLibrary: 'เลือกเกมอื่น',
    none: 'ยังไม่มีผลการแข่งขัน',
    place: (n: number) => `อันดับ ${n}`,
  },
  tournament: { title: 'ทัวร์นาเมนต์' },
  profiles: { title: 'ผู้เล่น' },
  settings: {
    title: 'ตั้งค่า',
    language: 'ภาษา',
    version: 'เวอร์ชัน',
  },
  player: {
    defaultName: (n: number) => `ผู้เล่น ${n}`,
  },
};
