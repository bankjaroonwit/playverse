# DEVELOPMENT ROADMAP

แผนนี้เป็นโครงสร้างการวางแผน ไม่ใช่ใบอนุญาตให้ข้ามการทดสอบ ทุกขั้นต้องผ่าน **เกณฑ์ผ่าน** และ **ได้รับอนุมัติจาก product owner** ก่อนเริ่มขั้นถัดไป

**ขั้นปัจจุบัน: Stage 1 สร้างเสร็จ รอ product owner อนุมัติ** (Stage 0 อนุมัติแล้ว 2026-12-03)

| Stage | งาน | เกณฑ์ผ่าน |
|---|---|---|
| **0 · วางแผน** | วิเคราะห์ requirement, ตัดสินใจ D-001 ถึง D-005, เขียนชุดเอกสาร `docs/` | product owner ตรวจและอนุมัติเอกสาร |
| **1 · Foundation** | scaffold โปรเจกต์, design tokens + UI kit พื้นฐาน, routing ครบ 10 หน้า (โครงเปล่า), i18n, Game Registry / Contract / Loader / Lifecycle / GameHost, **เกมทดสอบ 1 ตัว** (ไม่ใช่เกมจริง ใช้ทดสอบ lifecycle) | โหลดเกม → pause → resume → exit → โหลดใหม่ ได้โดยไม่มีของค้าง · ทำงานทั้งสองแนวจอบนมือถือจริง |
| **2 · Multiplayer core** | Players + profiles + guest, Session, Turn + หน้า handoff, Score + placement points, Input zones + เจ้าของ touch, Orientation + หน้าหมุนจอ, Storage + migration + export/import | unit test ของ core managers ผ่าน · ทดสอบ 4 zone บนมือถือจริงผ่าน |
| **3 · เกมทดสอบสถาปัตยกรรม** | Reaction Rush (same-screen reflex), Quiz Mayhem (hybrid + content pack), Physics Chaos (physics engine), Draw & Guess (วาด + ข้อมูลลับแบบ pass & play) | ทั้ง 4 เกมเล่นได้ครบและ product owner ได้ลองเล่น · ปรับ contract **ในขั้นนี้** ไม่ใช่หลังทำครบ 20 เกม |
| **4 · คลังเกมครบ** | อีก 16 เกม ทำเป็นชุดละประมาณ 4 เกม จัดกลุ่มตามชนิด renderer | ทุกเกมผ่าน Definition of Done ใน [GAME_CONTRACT.md](GAME_CONTRACT.md) §6 |
| **5 · Competitive & Party** | Tournament, ประวัติ, achievements, คะแนนรวม, สุ่มเกม, Daily Challenge (seed ตามวันที่), UI ของ modifiers | ปาร์ตี้หลายเกมเล่นได้ตั้งแต่ต้นจนจบ |
| **6 · Optimization & Offline** | งบประมาณ bundle, PWA, "ดาวน์โหลดทุกเกมไว้เล่นออฟไลน์", ประสิทธิภาพบน Android รุ่นล่าง | เล่นได้ในโหมดเครื่องบินหลังติดตั้ง · ผ่านการตรวจ PWA ของ Lighthouse |
| **7 · QA & Release** | ทดสอบข้ามอุปกรณ์ ทุกแนวจอ ทุกจำนวนผู้เล่น, regression | release checklist ผ่านการอนุมัติ |

## ผลตรวจ Stage 1 (2026-12-03)

| เกณฑ์ | ผล | วิธีตรวจ |
|---|---|---|
| โหลด → pause → resume → exit → โหลดใหม่ ไม่มีของค้าง | ✅ ผ่าน | เบราว์เซอร์จำลองมือถือ: เข้าออกเกม 6 รอบ (ทั้งระหว่างนับถอยหลังและระหว่างเล่น) `__playverse.liveGames` กลับเป็น 0 ทุกครั้ง ไม่มีคำเตือนของค้างใน console · unit test ของ controller |
| เริ่มใหม่, เล่นจนจบ → หน้าผลการแข่งขัน | ✅ ผ่าน | เบราว์เซอร์จำลองมือถือ |
| โหลดพัง → หน้าข้อผิดพลาด → ลองใหม่สำเร็จ | ✅ ผ่าน | เกม Broken Probe |
| หยุดเองเมื่อแอปไปเบื้องหลัง | ✅ ผ่าน | จำลอง `visibilitychange` และเปิด/ซ่อนหน้าต่างเบราว์เซอร์จริง |
| แนวตั้งและแนวนอน + หน้า "กรุณาหมุนจอ" | ✅ ผ่านในเบราว์เซอร์จำลอง (375×812 และ 812×375) | เกม Landscape Probe |
| ทั้งสองแนวจอ **บนมือถือจริง** | ⏳ **ยังไม่ได้ทดสอบ** | ต้องให้ product owner ลองบนมือถือผ่าน `npm run dev` (วง Wi-Fi เดียวกัน) |
| unit test / typecheck / lint / build | ✅ 36 test ผ่าน, ไม่มี error | `npm test`, `npm run build`, `npm run lint` |

## เรื่องที่ต้องตัดสินใจก่อนแต่ละขั้น

- ก่อน Stage 1: D-001 ถึง D-005 (ตัดสินแล้ว)
- ก่อน Stage 3: D-006 ถึง D-013 (ดู [DECISIONS.md](DECISIONS.md))
