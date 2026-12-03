# ARCHITECTURE

> สถานะ: **Stage 1 implement แล้ว** สำหรับ Game Core, App Shell, i18n, design system และ services พื้นฐาน
> สถานะของแต่ละระบบอยู่ในตาราง §3 (อัปเดตหลัง Stage 2)

## 1. ภาพรวม

PLAYVERSE เป็น single-page app ที่ทำงานฝั่ง client ล้วน ไม่มี server rendering และไม่มี backend ข้อมูลทั้งหมดอยู่ในเครื่อง

```
┌───────────────────────── App Shell (React) ─────────────────────────┐
│ Router · Pages · Design System (ui/) · i18n · Error boundaries · PWA │
├──────────────────────────── Platform Core ──────────────────────────┤
│ Game Core: Registry · Loader · Lifecycle state machine · GameHost    │
│ Players · Session · Turn · Score · Input · Orientation · Storage     │
│ Services: Seeded RNG · Audio · Haptics · Wake Lock · Timer · Disposer│
├──────────────────────────── Game Modules ───────────────────────────┤
│ 20 โมดูล: manifest (โหลดเสมอ) + implementation (lazy-load)           │
│ renderer เลือกได้ต่อเกม: DOM/React · Canvas 2D · Canvas + physics     │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. หลักการ

1. **Core เป็นเจ้าของ session, เกมเป็นเจ้าของ gameplay** — เกมไม่แตะ storage, router หรือรายชื่อผู้เล่นโดยตรง ได้รับข้อมูลผ่าน `GameContext` และส่งผลกลับผ่าน `ctx.finish()` (ดู [GAME_CONTRACT.md](GAME_CONTRACT.md))
2. **เกมไม่ผูกกับ engine** — เกม mount ลงใน host element ที่แพลตฟอร์มให้ ไม่ว่าจะใช้ React, Canvas หรือ physics library ก็ใช้ contract เดียวกัน
3. **แยก manifest ออกจาก implementation** — หน้า Library, ตัวกรอง, การตรวจ setup และหน้า Home อ่านแค่ manifest โค้ดเกมโหลดตอนกดเล่นเท่านั้น
4. **State machine เดียวคุม lifecycle ทุกเกม** — pause/resume/exit/dispose ทำงานเหมือนกันทุกเกม กัน memory leak และ event listener ค้าง
5. **Local-first** — state ระหว่างใช้งานอยู่ใน Zustand, ข้อมูลถาวรอยู่ใน IndexedDB ผ่าน repository interface

## 3. ระบบย่อย

| ระบบ | หน้าที่ | เอกสารที่เกี่ยวข้อง |
|---|---|---|
| *(สถานะ)* | ✅ = มีแล้ว · ◐ = มีบางส่วน (ระบุว่าส่วนไหนมาทีหลัง) | |
| **Game Core** ✅ | Registry (รวม manifest), Loader (dynamic import + error/retry), Lifecycle (state machine), Configuration (ตรวจ mode/player/orientation ก่อนเริ่ม), Resource management (preload asset, ปล่อยทรัพยากรตอน dispose), GameHost (component ที่ mount เกม) | GAME_CONTRACT |
| **Player System** ✅ (`core/players`, `stores/players`) | สร้างผู้เล่น, โปรไฟล์ถาวร + guest, ชื่อ, อวาตาร์ SVG, สีประจำตัว, ลำดับผู้เล่น | LOCAL_MULTIPLAYER, D-003, D-004 |
| **Session System** ✅ (`core/session`, `stores/session` — `context` บอกว่าเกมนี้เป็นส่วนของทัวร์นาเมนต์หรือ Daily Challenge) | เริ่ม session, ผูกผู้เล่นกับเกม, เก็บ config, จัดการรอบ, รวมผลลัพธ์ของ session (เช่น party หลายเกม) | — |
| **Input System** ✅ (`core/input` — ยังต้องทดสอบบนมือถือจริง) | Pointer Events, multi-touch, เจ้าของ touch ตาม zone, ป้องกัน gesture ของระบบ, ตรวจความสามารถอุปกรณ์ (จำนวนนิ้ว) | LOCAL_MULTIPLAYER |
| **Turn System** ✅ (`core/turn` + หน้า handoff ใน GameHost — ตัวจับเวลาต่อตาใช้ `ctx.timer` + `ctx.hud.setTimer`) | ลำดับตา, ผู้เล่นปัจจุบัน, เปลี่ยนตา, ตัวจับเวลาต่อตา, หน้าส่งมือถือ (handoff) | LOCAL_MULTIPLAYER |
| **Score System** ✅ (`core/score` — placement points ใช้ในทัวร์นาเมนต์และคะแนนรวม) | คำนวณคะแนน, จัดอันดับ, จัดการคะแนนเสมอ, ผลแมตช์, คะแนนทัวร์นาเมนต์ (placement points) | GAME_CONTRACT §5 |
| **Orientation System** ◐ (ตรวจแนวจอ + หน้าหมุนจอ + หยุดเกมอัตโนมัติ) | layout แนวตั้ง/แนวนอน, ตอบสนองการหมุนจอ, safe area, หน้า "กรุณาหมุนจอ" | LOCAL_MULTIPLAYER §6 |
| **Storage System** ✅ (`core/storage`: โปรไฟล์, ประวัติ, high score, ทัวร์นาเมนต์, ผล Daily Challenge, migration v1→v2, export/import — achievements คำนวณจากข้อมูลเหล่านี้ทุกครั้ง ไม่เก็บแยก) | ผู้เล่น, ประวัติเกม, high score, achievements, settings, ทัวร์นาเมนต์, schema version + migration, export/import ไฟล์สำรอง | §5 ด้านล่าง |

## 4. การไหลของ state

```
Pages ──อ่าน/สั่ง──▶ Zustand stores (players, session, settings)
                          │            ▲
                          ▼            │ ผลลัพธ์
                     GameHost ──mount──▶ Game Module
                          │
                          ▼
                 Repositories ──▶ IndexedDB / LocalStorage
```

- Zustand store แยกตามโดเมน อยู่ใน `src/stores/` ได้แก่ `useSettings` (ภาษา เสียง การสั่น ผลทดสอบจำนวนนิ้ว — LocalStorage), `usePlayers` (โปรไฟล์จาก IndexedDB + รายชื่อผู้เล่นปัจจุบันใน LocalStorage) และ `useSession` (session ที่กำลังเล่น, ผลล่าสุด, ตัวเลือกล่าสุดของแต่ละเกม)
- เกมไม่ import store โดยตรง ทุกอย่างผ่าน `GameContext` เพื่อให้เกมทดสอบแยกได้และเปลี่ยน core ได้โดยไม่กระทบเกม

## 5. Storage

| ข้อมูล | ที่เก็บ |
|---|---|
| ภาษา, เสียง, การสั่น, รายชื่อผู้เล่นปัจจุบัน (roster), ตัวเลือกล่าสุดของแต่ละเกม | LocalStorage |
| โปรไฟล์ผู้เล่น, ประวัติ, high score (top 10 ต่อเกม) ทัวร์นาเมนต์, ผล Daily Challenge (ดีที่สุดต่อคนต่อวัน) | IndexedDB `playverse` v2 (ผ่านไลบรารี `idb`) |

- ฐานข้อมูลมี schema version และรายการ migration (`core/storage/db.ts`) ตั้งแต่วันแรก
- ไฟล์สำรองมี `schemaVersion` ไฟล์จากเวอร์ชันที่ใหม่กว่าแอปจะถูกปฏิเสธ (ไม่เขียนทับข้อมูล)
- ผู้เล่นขาจรไม่มีสถิติระยะยาว แต่ชื่อของเขายังอยู่ในประวัติและตาราง high score ของเกมนั้น
- เรียก `navigator.storage.persist()` เพื่อขอให้เบราว์เซอร์ไม่ลบข้อมูล
- มีปุ่ม export/import ข้อมูลเป็นไฟล์ JSON ใน Settings (เหตุผล: iOS ลบข้อมูลเว็บที่ไม่ได้ติดตั้งเมื่อไม่ได้เปิดเกิน 7 วัน)

## 6. Performance และการเคลียร์ทรัพยากร

- แต่ละเกมเป็น chunk แยก โหลดเมื่อเล่น
- งบประมาณ JS ของ shell ประมาณ ≤ 150KB gzip (ทบทวนอีกครั้งใน Stage 6)
- `Disposer` (`core/services/disposer.ts`): เกมลงทะเบียน listener, timeout, ResizeObserver และ cleanup อื่น ๆ ผ่านตัวนี้ ตอน dispose จะเคลียร์ทั้งหมดอัตโนมัติ
- **Frame loop และตัวจับเวลาเป็นของแพลตฟอร์ม** (`GameController` + `GameClock`): มี requestAnimationFrame เพียงตัวเดียวต่อเกม ทำงานเฉพาะสถานะ running เกมจึงไม่ต้องเขียนโค้ดหยุด loop เอง และไม่มี rAF ทำงานตอน pause (ประหยัดแบต)
- ตรวจของค้าง: หลัง dispose ถ้ายังมีทรัพยากรเหลือ โหมด dev จะเตือนใน console และดูเกมที่ยังมีชีวิตได้จาก `window.__playverse.liveGames`
- หยุดเกมอัตโนมัติเมื่อแอปไปอยู่เบื้องหลัง (`visibilitychange`)
- Canvas จำกัด devicePixelRatio ไม่เกิน 2 เพื่อประหยัดแบตเตอรี่

## 7. โครงสร้างโฟลเดอร์ (แผน)

```
playverse/
├─ public/                  ไอคอน, asset ของ PWA manifest, ฟอนต์, เสียงคงที่
├─ docs/                    เอกสารทั้งหมด
├─ src/
│  ├─ app/                  router, AppShell, ErrorPage, registry instance (PWA: Stage 6)
│  ├─ pages/                Home, Library, GameDetails, PlayerSetup, GameConfig, Play, Results,
│  │                        Profiles, Settings, TouchTest, StubPages (tournament)
│  ├─ core/
│  │  ├─ game/              contract.ts, registry.ts, loader.ts, lifecycle.ts, controller.ts, GameHost.tsx
│  │  ├─ orientation/       ตรวจแนวจอ
│  │  ├─ players/           roster, สี, อวาตาร์, แปลง roster เป็นผู้เล่นของ session
│  │  ├─ session/           โหมดที่เล่นได้, ค่าเริ่มต้น, สร้าง SessionConfig
│  │  ├─ turn/ score/ input/  ลำดับตา, จัดอันดับ + placement points, zone + เจ้าของ pointer
│  │  ├─ storage/           schema, migration, repositories, backup
│  │  ├─ services/          disposer, rng, clock (timer + frame loop), wakeLock, audio, haptics
│  │  └─ i18n/              ชนิดข้อมูล dictionary, th.ts, en.ts
│  ├─ stores/               Zustand stores: settings, players, session
│  ├─ features/             library/, players/ (ตัวเลือกอวาตาร์/สี, ProfileEditor), history/, quickplay/ tournament/ (สร้าง/เล่น/ตาราง), daily-challenge/ (เกมประจำวันตาม seed วันที่), achievements/ (17 อัน + หน้ารายละเอียดโปรไฟล์)
│  ├─ ui/                   Button, Card, Sheet, Avatar, PlayerChip, HandoffScreen,
│  │                        Countdown, ScoreBar, RotatePrompt …
│  ├─ games/
│  │  ├─ _dev/              เกมทดสอบสำหรับนักพัฒนา (ไม่ใช่ 20 เกม, ซ่อนใน production)
│  │  ├─ _shared/           helper ที่หลายเกมใช้ร่วม: react.tsx (mountReact — สะพาน React ↔ lifecycle), ui.tsx (สี ปุ่ม แถบคะแนนของเกม DOM), AttemptRunner.tsx + attempts.ts (ผลัดกันเล่นทีละคนนับครั้งที่ดีที่สุด), canvas.ts (ขนาด canvas + อนุภาค), ArenaShell.ts + arena.ts (เกมจอเดียวแบบคนสุดท้ายที่รอด),
│  │  │                     ZoneBox.tsx (วาง element ตาม zone + หมุนตามทิศผู้เล่น), hooks.ts, text.ts,
│  │  │                     recent.ts (จำเนื้อหาที่เพิ่งออกใน localStorage ไม่ให้ซ้ำข้ามเกม)
│  │  ├─ index.ts           รายการ manifest (แหล่งข้อมูลของ registry)
│  │  └─ <game-id>/         เช่น reaction-rush, quiz-mayhem, physics-chaos, draw-guess
│  │     ├─ manifest.ts     metadata อย่างเดียว โหลดเสมอ
│  │     ├─ index.ts        export function mount() — lazy-load
│  │     ├─ logic.ts        กติกาและการให้คะแนนแบบ pure function + logic.test.ts
│  │     ├─ App.tsx         หน้าจอเกม (React) หรือ canvas renderer ใน index.ts (+ sim.ts สำหรับ physics)
│  │     ├─ text.ts         ข้อความในเกม ไทย/อังกฤษ
│  │     ├─ content/        content pack เป็นไฟล์ .ts สองภาษา (คำถาม, คลังคำ)
│  │     └─ README.md       กติกา โหมด การให้คะแนน modifiers
│  └─ styles/
└─ tests/e2e/
```

กฎการ import: `games/*` import จาก core ได้เฉพาะ `core/game/contract`, `core/services` และ `core/score` ใช้ `ui/` และ `games/_shared` ได้ ห้าม import จาก `pages/`, `features/`, `app/`, `stores/` หรือเกมอื่น — **บังคับด้วย ESLint** (`no-restricted-imports` ใน `eslint.config.js`)
