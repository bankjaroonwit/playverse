# ARCHITECTURE

> สถานะ: **Stage 1 implement แล้ว** สำหรับ Game Core, App Shell, i18n, design system และ services พื้นฐาน
> ระบบ Players / Session / Turn / Score / Input / Storage ฉบับเต็มจะทำใน Stage 2 (ส่วนที่มีตอนนี้เป็นแบบขั้นต่ำและระบุไว้ในตาราง §3)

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
| *(สถานะ)* | ✅ = มีแล้วใน Stage 1 · ◐ = มีแบบขั้นต่ำ · ⏳ = Stage 2 | |
| **Game Core** ✅ | Registry (รวม manifest), Loader (dynamic import + error/retry), Lifecycle (state machine), Configuration (ตรวจ mode/player/orientation ก่อนเริ่ม), Resource management (preload asset, ปล่อยทรัพยากรตอน dispose), GameHost (component ที่ mount เกม) | GAME_CONTRACT |
| **Player System** ◐ (ตอนนี้มีแค่ guest อัตโนมัติ) | สร้างผู้เล่น, โปรไฟล์ถาวร + guest, ชื่อ, อวาตาร์ SVG, สีประจำตัว, ลำดับผู้เล่น | LOCAL_MULTIPLAYER, D-003, D-004 |
| **Session System** ◐ (เก็บผลล่าสุด + config เริ่มต้น) | เริ่ม session, ผูกผู้เล่นกับเกม, เก็บ config, จัดการรอบ, รวมผลลัพธ์ของ session (เช่น party หลายเกม) | — |
| **Input System** ⏳ (ตอนนี้กันแค่ gesture ของเบราว์เซอร์ในพื้นที่เล่น) | Pointer Events, multi-touch, เจ้าของ touch ตาม zone, ป้องกัน gesture ของระบบ, ตรวจความสามารถอุปกรณ์ (จำนวนนิ้ว) | LOCAL_MULTIPLAYER |
| **Turn System** ⏳ | ลำดับตา, ผู้เล่นปัจจุบัน, เปลี่ยนตา, ตัวจับเวลาต่อตา, หน้าส่งมือถือ (handoff) | LOCAL_MULTIPLAYER |
| **Score System** ◐ (สะสมคะแนนต่อผู้เล่นระหว่างเกม) | คำนวณคะแนน, จัดอันดับ, จัดการคะแนนเสมอ, ผลแมตช์, คะแนนทัวร์นาเมนต์ (placement points) | GAME_CONTRACT §5 |
| **Orientation System** ◐ (ตรวจแนวจอ + หน้าหมุนจอ + หยุดเกมอัตโนมัติ) | layout แนวตั้ง/แนวนอน, ตอบสนองการหมุนจอ, safe area, หน้า "กรุณาหมุนจอ" | LOCAL_MULTIPLAYER §6 |
| **Storage System** ◐ (มีแค่ settings ใน LocalStorage) | ผู้เล่น, ประวัติเกม, high score, achievements, settings, ทัวร์นาเมนต์, schema version + migration, export/import ไฟล์สำรอง | §5 ด้านล่าง |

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

- Zustand store แยกตามโดเมน อยู่ใน `src/stores/` ตอนนี้มี `useSettings` (ภาษา, เก็บใน LocalStorage) และ `useSession` (ผลการแข่งขันล่าสุด) ส่วน players store มาใน Stage 2
- เกมไม่ import store โดยตรง ทุกอย่างผ่าน `GameContext` เพื่อให้เกมทดสอบแยกได้และเปลี่ยน core ได้โดยไม่กระทบเกม

## 5. Storage

| ข้อมูล | ที่เก็บ |
|---|---|
| ภาษา, เสียง, ค่าเล็ก ๆ ของ UI | LocalStorage |
| โปรไฟล์ผู้เล่น, ประวัติ, high score, achievements, ทัวร์นาเมนต์ | IndexedDB (ผ่านไลบรารี `idb`) |

- ทุก object store มี schema version และ migration ตั้งแต่วันแรก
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
│  ├─ pages/                HomePage, LibraryPage, GameDetailsPage, PlayPage, ResultsPage,
│  │                        SettingsPage, StubPages (setup/config/tournament/profiles)
│  ├─ core/
│  │  ├─ game/              contract.ts, registry.ts, loader.ts, lifecycle.ts, controller.ts, GameHost.tsx
│  │  ├─ orientation/       ตรวจแนวจอ (Stage 1) → Orientation Manager เต็ม (Stage 2)
│  │  ├─ players/ session/ turn/ score/ input/ storage/   (Stage 2)
│  │  ├─ services/          disposer, rng, clock (timer + frame loop), wakeLock — audio/haptics: Stage 2
│  │  └─ i18n/              ชนิดข้อมูล dictionary, th.ts, en.ts
│  ├─ stores/               Zustand stores: settings, session
│  ├─ features/             library/ (GameCard) — tournament/ achievements/ daily-challenge/ history/ modifiers/ ใน Stage 5
│  ├─ ui/                   Button, Card, Sheet, Avatar, PlayerChip, HandoffScreen,
│  │                        Countdown, ScoreBar, RotatePrompt …
│  ├─ games/
│  │  ├─ _dev/              เกมทดสอบสำหรับนักพัฒนา (ไม่ใช่ 20 เกม, ซ่อนใน production)
│  │  ├─ _shared/           helper ที่หลายเกมใช้ร่วม (สร้างเมื่อมีเกมจริงตั้งแต่ Stage 3)
│  │  ├─ index.ts           รายการ manifest (แหล่งข้อมูลของ registry)
│  │  └─ <game-id>/
│  │     ├─ manifest.ts     metadata อย่างเดียว โหลดเสมอ
│  │     ├─ index.ts        export function mount() — lazy-load
│  │     ├─ logic/          กติกาและการให้คะแนนแบบ pure function มี unit test
│  │     ├─ view/           React component หรือ Canvas renderer
│  │     ├─ content/        th.json / en.json
│  │     └─ README.md       กติกา โหมด การให้คะแนน modifiers
│  └─ styles/
└─ tests/e2e/
```

กฎการ import: `games/*` import จาก core ได้เฉพาะ `core/game/contract` และ `core/services` ใช้ `ui/` และ `games/_shared` ได้ ห้าม import จาก `pages/`, `features/`, `app/`, `stores/` หรือเกมอื่น — **บังคับด้วย ESLint** (`no-restricted-imports` ใน `eslint.config.js`)
