# GAME CONTRACT

> สถานะ: **implement แล้วใน Stage 1** — โค้ดจริงอยู่ที่ `src/core/game/contract.ts` (ถ้าเอกสารกับโค้ดไม่ตรงกัน ให้ถือโค้ดเป็นหลักและแก้เอกสาร) เพิ่ม input/turns/audio/haptics แล้วใน Stage 2 อาจปรับอีกใน Stage 3 (ทดสอบกับ 4 เกมแรก) ทุกการเปลี่ยนแปลงต้องบันทึกใน [DECISIONS.md](DECISIONS.md)

## 1. หลักการ

- แพลตฟอร์มเป็นเจ้าของ lifecycle ของ session และข้อมูลผู้เล่น
- เกมเป็นเจ้าของกลไกการเล่นของตัวเอง
- แพลตฟอร์มต้อง **ไม่ถือว่าทุกเกมรองรับทุกโหมด** และต้องตรวจความสามารถของเกมก่อนให้ผู้เล่นเลือก config ที่เกมไม่รองรับ

## 2. Manifest (โหลดเสมอ, metadata อย่างเดียว)

```ts
type Mode = 'solo' | 'passAndPlay' | 'sameScreen' | 'hybrid';
type Orientation = 'portrait' | 'landscape';
type Category = 'chaos' | 'party' | 'skill' | 'brain' | 'weird';
type LocalizedText = { th: string; en: string };

interface GameManifest {
  id: string;                                   // kebab-case ไม่ซ้ำ ใช้เป็น URL ด้วย เช่น 'reaction-rush'
  name: LocalizedText;
  description: LocalizedText;
  category: Category;
  modes: Partial<Record<Mode, { minPlayers: number; maxPlayers: number }>>;
  orientations: Orientation[];                  // ต้องมีอย่างน้อย 1
  input: {
    minTouchPoints: number;                     // จำนวนนิ้วพร้อมกันที่ต้องใช้
    drawing?: boolean;
    textEntry?: boolean;
    keyboardOptional?: boolean;
  };
  engine: 'dom' | 'canvas2d' | 'physics';
  assets: { preload?: string[]; locales: ('th' | 'en')[] };
  settings?: GameSettingDef[];                  // ตัวเลือกแบบ select: { id, label, options[], default }
  modifiers?: ModifierDef[];                    // { id, name, description }
  sessionLengthSec: [min: number, max: number];
  emoji: string;                                // ใช้บนการ์ดจนกว่าจะมีภาพจริง
  hudScores?: boolean;                          // false = ซ่อนคะแนนในแถบผู้เล่นของ HUD (เช่น เกมที่คะแนนเป็นเวลา)
  dev?: boolean;                                // เกมทดสอบ ซ่อนใน production
  load: () => Promise<GameModule>;              // dynamic import → chunk แยก
}
```

Registry ตรวจ manifest ทุกตัวตอนเริ่มแอป (`validateManifest`) ถ้าผิดจะ throw ทันที กติกาที่ตรวจ: id เป็น kebab-case และไม่ซ้ำ, name/description มีทั้งไทยและอังกฤษ, solo ต้อง 1 คนพอดี, โหมดหลายคนต้อง ≥ 2 คน, ไม่เกิน 8 คน, `sameScreen.maxPlayers` ไม่เกินเพดานใน [LOCAL_MULTIPLAYER.md](LOCAL_MULTIPLAYER.md) §2, มีแนวจออย่างน้อย 1, ค่า default ของ setting ต้องอยู่ในตัวเลือก

ก่อนเริ่มเกม แพลตฟอร์มใช้ `supports(manifest, { mode, players, orientation })` ตรวจว่า config นั้นเกมรองรับหรือไม่

## 3. สิ่งที่แพลตฟอร์มส่งให้เกม และสิ่งที่เกมต้องมี

```ts
interface GameContext {
  players: SessionPlayer[];        // { id, name, color: { hex, onHex, shape } } ตามลำดับใน session
  mode: Mode;
  settings: Record<string, string>;
  modifiers: string[];
  rng: SeededRng;                  // ห้ามใช้ Math.random() ในตรรกะเกม
  locale: 'th' | 'en';
  orientation: Orientation;        // getter ค่าปัจจุบัน (เกมควรฟัง resize ของ host ด้วย)
  timer: TimerService;             // now() / after(ms) / every(ms) — นับเฉพาะเวลาที่เล่นอยู่
  disposer: Disposer;              // listen / timeout / observeResize / add
  hud: { setTimer(ms: number | null): void };  // ตัวจับเวลาบน HUD ของแพลตฟอร์ม
  onFrame(cb: (dtMs, nowMs) => void): () => void;  // เรียกเฉพาะตอน running, dt ถูกจำกัดที่ 100ms
  reportScore(playerId: string, delta: number): void;
  finish(result: GameResult): void;
  requestPause(): void;
}

interface GameInstance {
  start(): void;
  pause(): void;
  resume(): void;
  reset(): void;                   // กลับสู่ ready ด้วย config เดิม (เริ่มใหม่ / รีแมตช์)
  dispose(): void;                 // เคลียร์สิ่งที่ไม่ได้ลงทะเบียนกับ ctx.disposer
}

// ไฟล์ index.ts ของแต่ละเกม export ฟังก์ชัน mount ตรง ๆ:
export function mount(host: HTMLElement, ctx: GameContext): GameInstance | Promise<GameInstance>;
```

**บริการที่เพิ่มใน Stage 2** (อยู่ใน `GameContext` ด้วย):

```ts
input: {
  maxTouchPoints: number;                      // จำนวนนิ้วที่อุปกรณ์รายงาน (หรือผลจากหน้าทดสอบการแตะ)
  layoutZones(count: number): ZoneRect[];      // แบ่งจอ 1–4 zone ตามแนวจอปัจจุบัน
  bindZones(el, zones, { down, move, up }): () => void;  // pointer ผูกกับ zone ที่เริ่มแตะ, เคลียร์เองตอน dispose
};
turns: {
  order: string[]; current: string; round: number; turn: number;  // playerId ของตาปัจจุบัน
  peekNext(): string;
  next(): string;                                 // เปลี่ยนตา (HUD ไฮไลต์ผู้เล่นคนใหม่)
  handoff(playerId?: string, opts?: { message?: string }): Promise<void>;  // หน้า "ส่งมือถือให้…" เวลาเกมหยุดจนกว่าจะกดพร้อม
  reset(): void;
};
audio: { play(name: SoundName): void; enabled?(): boolean };  // ปิดตาม Settings · เกมที่สังเคราะห์เสียงเองบน audioContext() ต้องเช็ก enabled() ก่อนเล่น
haptics: { supported: boolean; vibrate(pattern): void };  // iPhone ไม่สั่น ห้ามใช้เป็นสัญญาณเดียว
```

`SessionPlayer` มี `avatarId` (อวาตาร์ SVG) และ `color { hex, onHex, shape }` — `ZoneRect` และชนิดอื่นของ input ถูก re-export จาก `@/core/game/contract` เกมจึงไม่ต้อง import `@/core/input`

ตัวช่วยจัดอันดับ: เกม import `@/core/score` ได้ (`resultFromScores(scores, { lowerIsBetter })` สร้าง `GameResult` แบบ competition ranking 1, 1, 3)

**สิ่งที่แพลตฟอร์มทำให้อัตโนมัติ:**
- frame loop และตัวจับเวลา หยุดเองตอน pause ไม่ต้องเขียนโค้ดหยุดเอง
- `reset()`: ยกเลิก timer ที่ค้าง ตั้งเวลาเกมเป็น 0 และล้างคะแนน แต่ **onFrame และทรัพยากรใน disposer ยังอยู่** เพราะเป็นของเกมที่ mount ไว้ ไม่ใช่ของรอบใดรอบหนึ่ง
- `dispose()`: เคลียร์ disposer, timer, onFrame และลบ element ใน host ทั้งหมด
- error ที่เกิดใน listener, timer หรือ frame callback ถูกจับไว้ แล้วเปลี่ยนสถานะเกมเป็น error

## 4. Lifecycle

```
idle → loading → ready → running ⇄ paused → finished ─┬─ reset → ready
           │                                          └─ dispose → disposed
           └─(error)→ error → retry → loading
```

| สถานะ | ใครเปลี่ยน | ความหมาย |
|---|---|---|
| idle → loading | Core | เปิดหน้าเล่นเกม, Loader เรียก `manifest.load()` (cache ไว้, ถ้าล้มเหลวจะไม่ cache, timeout 20 วินาที) |
| loading → ready | Core | `mount()` resolve แล้ว |
| ready → running | Core | การ์ดแนะนำเกมนับถอยหลัง 3-2-1 แล้วรอผู้เล่นกด "พร้อมแล้ว เริ่มเลย!" จึงเรียก `start()` พร้อมขึ้น "ลุย!" (ไม่นับถอยหลังถ้าแนวจอไม่ถูก) · หน้าส่งมือถือใบแรกของผู้เล่นคนแรกภายใน 2.5 วินาทีหลังเริ่มจะถูกข้าม เพราะเพิ่งกดยืนยันไป |
| running ⇄ paused | Core | ปุ่ม pause, `ctx.requestPause()`, แอปไปเบื้องหลัง, หมุนจอผิดแนว (เล่นต่อเมื่อผู้เล่นกด "เล่นต่อ" เท่านั้น) |
| running → finished | เกม | เกมเรียก `ctx.finish(result)` |
| paused → ready | Core | "เริ่มใหม่" ในเมนู pause เรียก `reset()` |
| error → loading | Core | ปุ่ม "ลองใหม่" |
| * → disposed | Core | ออกจากเกม เรียก `dispose()` แล้วตรวจว่า disposer ว่าง |

ข้อผิดพลาดตอนโหลดหรือระหว่างเล่นถูกกักไว้ใน error boundary ของ GameHost ไม่ทำให้แอปล่ม

## 5. ผลลัพธ์และคะแนน

```ts
interface GameResult {
  rankings: { playerId: string; rawScore: number; placement: number }[]; // เสมอได้ (placement ซ้ำ)
  scoreUnit: 'points' | 'ms' | 'count' | 'level';
  lowerIsBetter?: boolean;         // เช่น เวลาตอบสนอง
  stats?: Record<string, number>;  // ใช้กับ achievements
}
```

- **High score** ของแต่ละเกมใช้ `rawScore`
- **ทัวร์นาเมนต์และคะแนนรวมข้ามเกม** ใช้ placement points เท่านั้น: อันดับ 1 ได้ N คะแนน (N = จำนวนผู้เล่น) ลดลงทีละ 1
- **เสมอ:** ผู้เล่นที่เสมอได้อันดับเดียวกันและได้ค่าเฉลี่ยของคะแนนช่วงอันดับนั้น เช่น 2 คนเสมออันดับ 1 ใน 4 คน → ได้คนละ (4+3)/2 = 3.5

แพลตฟอร์มแสดงคะแนนในหน้าผลด้วย `formatScore(rawScore, scoreUnit)` (`ms` → "123 ms", `level` → "Lv 3") ถ้ามีผู้เล่นคนเดียว หัวข้อจะเป็น "X ทำได้ …" แทน "X ชนะ!" helper `resultFromScores()` ใน `@/core/score` จัดอันดับแบบแข่งขัน (เสมอได้อันดับเดียวกัน)

### เกมที่เขียนด้วย React (Stage 3)

เกมแบบ DOM ใช้ `mountReact(App)` จาก `@/games/_shared/react` แทนการเขียน `mount()` เอง: สะพานนี้แปลง lifecycle เป็น `life = { phase: 'ready' | 'running' | 'paused', epoch }` แล้ว `reset()` เพิ่ม epoch เพื่อ remount แอปใหม่ทั้งก้อน กติกาสำหรับ App:
- เริ่มเอฟเฟกต์ของเกมเมื่อ `life.phase !== 'ready'` เท่านั้น
- ใช้ `ctx.timer` (หยุดตามการ pause) ไม่ใช้ `setTimeout` ตรง ๆ
- ไม่ใช้ `StrictMode` เพราะ `ctx.turns.handoff()` ที่ถูกเรียกซ้ำยกเลิกไม่ได้

เกม canvas (เช่น Physics Chaos) เขียน `mount()` เองและใช้ `ctx.onFrame` + `ctx.input.bindZones`

## 6. Definition of Done ของแต่ละเกม

เกมจะถือว่าเสร็จเมื่อครบทุกข้อ:

- [ ] manifest ครบและผ่านการตรวจของ registry
- [ ] `README.md` ของเกม: กติกา โหมด การให้คะแนน modifiers
- [ ] ตรรกะเกมเป็น pure function และมี unit test
- [ ] เล่นได้ครบ loop ทุกโหมดที่ประกาศ บนมือถือจริง ทุกแนวจอที่ประกาศ
- [ ] content ครบทั้งไทยและอังกฤษ (ถ้าเกมมี content)
- [ ] pause/resume/reset/dispose ถูกต้อง ไม่มีของค้าง
- [ ] ไม่ต้องใช้คีย์บอร์ดหรือเมาส์
