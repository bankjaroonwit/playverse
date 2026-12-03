# PLAYVERSE

> **ONE PHONE. MANY PLAYERS. TOTAL CHAOS.**

PLAYVERSE คือ Web Game Hub แบบ mobile-first สำหรับเล่นปาร์ตี้กับเพื่อนบน **มือถือเครื่องเดียว** มีมินิเกม 20 เกม รองรับ 1–8 คน (แต่ละเกมกำหนดจำนวนเอง) เล่นได้ทั้งแบบส่งมือถือต่อกัน (Pass & Play) และแบบเล่นพร้อมกันบนจอเดียว ไม่มีระบบออนไลน์ ไม่ต้องสมัครบัญชี และเล่นออฟไลน์ได้หลังติดตั้ง

## สถานะปัจจุบัน

**Stage 3 — เกมทดสอบสถาปัตยกรรม: ทำครบ 4 เกมแล้ว ปรับตาม play-test รอบแรกแล้ว รอ product owner ลองเล่นอีกรอบและอนุมัติ**

สิ่งที่มีแล้ว:
- Stage 1: โครงแอป, ระบบดีไซน์, เมนูนำทาง, routing, ระบบสองภาษา (ไทย/อังกฤษ), Game Registry / Contract / Loader / Lifecycle / GameHost
- Stage 2: ผู้เล่น (โปรไฟล์ถาวร + ผู้เล่นขาจร, อวาตาร์ SVG 12 แบบ, สี 8 สี), หน้าเลือกผู้เล่นและตั้งค่าเกม, Session, ระบบผลัดตา + หน้าส่งมือถือ, คะแนน + อันดับ + placement points, zone สำหรับเล่นพร้อมกันบนจอเดียว (สูงสุด 4) + เจ้าของ touch, ประวัติและ high score ใน IndexedDB, สำรอง/นำเข้าข้อมูลเป็นไฟล์, เสียงเอฟเฟกต์และการสั่น, หน้าทดสอบการแตะหลายนิ้ว

- Stage 3: เกมจริง 4 เกม (จาก 20)

| เกม | โหมด | แนวจอ | จุดที่ใช้ทดสอบสถาปัตยกรรม |
|---|---|---|---|
| ⚡ Reaction Rush | เดี่ยว 1 · จอเดียว 2–4 · ส่งต่อ 2–8 | ทั้งสองแนว | zone พร้อมกัน, จับเวลาแม่นยำ, คะแนนแบบน้อยดีกว่า |
| ❓ Quiz Mayhem | เดี่ยว 1 · จอเดียว 2–4 · ส่งต่อ 2–8 | ทั้งสองแนว | content pack 229 ข้อ สองภาษา (ไม่ออกซ้ำข้ามเกม), ตัวจับเวลาที่หยุดได้ |
| 💥 Physics Chaos | เดี่ยว 1 (สู้บอท) · จอเดียว 2–4 | แนวนอน | Planck.js, canvas, ปุ่มตาม zone (กดค้าง/ปล่อย), ไอเท็ม, สิ่งกีดขวาง |
| 🎨 Draw & Guess | ไฮบริด 2–8 | แนวตั้ง | ข้อมูลลับ + หน้าส่งมือถือ, วาดบน canvas (16 สี, 4 หัวแปรง, ยางลบ, เทสี), คลังคำ 274 คำ |

อีก 16 เกมมาใน Stage 4 หน้าที่ระบบยังไม่มาจะแสดงป้ายบอกว่าฟีเจอร์มาใน Stage ไหน

## วิธีรัน

ต้องมี Node.js 22 ขึ้นไป

```powershell
npm install
```

```powershell
npm run dev
```

เปิด http://localhost:5173 บนคอมพิวเตอร์ ถ้าจะลองบนมือถือที่ต่อ Wi-Fi วงเดียวกัน ให้ใช้ที่อยู่ `Network:` ที่ terminal แสดง

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | dev server (เปิดให้เครื่องในวง LAN เข้าได้) |
| `npm run build` | ตรวจ type แล้ว build เวอร์ชันจริงลง `dist/` |
| `npm test` | unit test (Vitest) |
| `npm run lint` | ESLint รวมกฎขอบเขตการ import ของเกม |
| `npm run typecheck` | ตรวจ type อย่างเดียว |

เกมทดสอบ (Lifecycle Lab, Zone Race, Turn Tapper, Landscape Probe, Broken Probe) แสดงเฉพาะตอน `npm run dev` หรือ build ด้วย `VITE_DEV_GAMES=1`

## เอกสาร

| เอกสาร | เนื้อหา |
|---|---|
| [PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) | ตัวตนของโปรดักต์ ประสบการณ์หลัก และรายชื่อ 20 เกม |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | โครงสร้างระบบ ระบบย่อย และโครงสร้างโฟลเดอร์ |
| [GAME_CONTRACT.md](docs/GAME_CONTRACT.md) | สัญญาระหว่างแพลตฟอร์มกับเกม (manifest, lifecycle, ผลลัพธ์) |
| [LOCAL_MULTIPLAYER.md](docs/LOCAL_MULTIPLAYER.md) | การเล่นหลายคนบนเครื่องเดียว ข้อจำกัด multi-touch และข้อจำกัดของอุปกรณ์ |
| [UX_SPECIFICATION.md](docs/UX_SPECIFICATION.md) | หน้าต่าง ๆ flow การใช้งาน และแนวทางดีไซน์ |
| [TECH_STACK.md](docs/TECH_STACK.md) | เทคโนโลยีที่เลือก เวอร์ชัน และเหตุผล |
| [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | ขั้นตอนการพัฒนาและเกณฑ์ผ่านของแต่ละขั้น |
| [DECISIONS.md](docs/DECISIONS.md) | บันทึกการตัดสินใจ และเรื่องที่ยังรอตัดสินใจ |

## ค่าใช้จ่าย

ทุกอย่างใช้เครื่องมือฟรีและโอเพนซอร์ส ไม่มี backend ไม่มี API แบบเสียเงิน
