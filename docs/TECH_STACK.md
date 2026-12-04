# TECH STACK

> สถานะ: **ติดตั้งแล้วใน Stage 1** เวอร์ชันจริงดูที่ `package.json` / `package-lock.json`

## 1. ที่เลือกแล้ว

| เทคโนโลยี | ใช้ทำอะไร | เหตุผล |
|---|---|---|
| **Vite 7** | build tool + dev server | แอปทำงานฝั่ง client ล้วน ไม่ต้องใช้ server rendering, build เร็ว, มี plugin PWA ที่เสถียร (D-001) |
| **React 19** | shell, หน้าต่าง ๆ, เกมแบบ DOM | — |
| **React Router 7** | routing ฝั่ง client, แยก chunk รายหน้า | — |
| **TypeScript 5.9** (strict + noUncheckedIndexedAccess) | ทั้งโปรเจกต์ | contract ของเกมต้องมี type ชัดเจน |
| **Tailwind CSS 4** | styling + design tokens | token แปลงเป็น CSS variables ได้ เหมาะกับสีผู้เล่น |
| **Motion** *(ยังไม่ติดตั้ง)* | แอนิเมชันของ UI | Stage 1 ใช้ CSS animation พอแล้ว จะติดตั้งเมื่อต้องการแอนิเมชันที่ CSS ทำไม่ได้ (เช่น หน้าประกาศผู้ชนะ) |
| **Zustand 5** | shared state | เล็ก, ใช้นอก React ได้ |
| **idb 8** | ห่อ IndexedDB | เล็กมาก (~1KB), มี version/migration — ใช้ **fake-indexeddb** ใน unit test |
| **LocalStorage** | ค่าตั้งเล็ก ๆ | ภาษา, เสียง, การสั่น, roster, ตัวเลือกล่าสุดของแต่ละเกม |
| **Web Audio API** | เสียงเอฟเฟกต์ | สังเคราะห์เสียงด้วยโค้ด ไม่มีไฟล์เสียง ไม่มีค่าลิขสิทธิ์ (D-018) |
| **vite-plugin-pwa** (Workbox) *(Stage 6)* | Service Worker + manifest | แคช shell ล่วงหน้า, แคชเกมเมื่อเล่นครั้งแรก, ดาวน์โหลดทั้งหมดได้จาก Settings |
| **Canvas 2D** | เกม reflex / aim / dodge / stack | เบา ควบคุมได้เต็มที่ |
| **i18n ที่เขียนเอง** | ไทย/อังกฤษ | dictionary มี type, ไม่ต้องใช้ i18next สำหรับ 2 ภาษา |
| **Vitest 4** | unit test | core managers และตรรกะเกม |
| **Playwright** *(ยังไม่ติดตั้ง)* | e2e test บนมือถือจำลอง | flow หลักและการสลับเกม (multi-touch ยังต้องทดสอบบนเครื่องจริง) |
| **ESLint 9 + Prettier** | คุณภาพโค้ด | รวมถึงกฎห้าม import ข้ามขอบเขต (ดู ARCHITECTURE §7) |
| **npm** | package manager | มีในเครื่องอยู่แล้ว |
| **ฟอนต์ Mitr + Kanit** (`@fontsource`) | Mitr = หัวข้อ, Kanit = เนื้อหา | รองรับไทย+อังกฤษ, OFL ฟรี, bundle มากับแอปจึงใช้ออฟไลน์ได้ (D-014) |

**ทำไมไม่ใช้เวอร์ชันล่าสุดทุกตัว (D-015):** ณ ธ.ค. 2026 มี TypeScript 7, Vite 8, React Router 8 และ Vitest 5 แล้ว แต่ typescript-eslint ยังรองรับ TypeScript ต่ำกว่า 6.1 เท่านั้น จึงเลือก major ก่อนหน้าที่เสถียรและเข้ากันได้ทั้งชุด อัปเกรดได้ภายหลังเมื่อเครื่องมือรองรับ

- **iTunes Search API — เพลงตัวอย่าง 30 วินาทีของ Apple Music** (เกมเพลง D-036) — ฟรี ไม่ต้องใช้คีย์ เรียกตอนเปิดเกมเพลงเท่านั้น ต้องต่ออินเทอร์เน็ต · ค้นหาได้ประมาณ 20 ครั้ง/นาที (ใช้ตอนคัดรายชื่อเพลง) ส่วนในเกมใช้ `lookup` ครั้งเดียวต่อเกม · เล่นผ่าน `<audio>` (`games/_shared/itunes.ts`) เฉลยแสดงลิงก์ไป Apple Music

- **LRCLIB** (lrclib.net) — เนื้อเพลงให้ดีเจในเกมทายเพลงจากเนื้อร้อง ฟรี ไม่ต้องใช้คีย์ โหลดทีละเพลงตอนเล่น (ยิงพร้อมกันมาก ๆ จะโดนจำกัด เลยลองใหม่ 1 ครั้งอัตโนมัติ)
- **jsdom** (dev) — ใช้ใน `src/app/playthrough.test.ts` เล่นทุกเกมแบบหลายคนจนจบด้วยนาฬิกาจำลอง

## 2. ยังรอตัดสินใจ

| เรื่อง | ทางเลือก | คำแนะนำ |
|---|---|---|
| Physics engine (D-006 ✅) | **Planck.js** (Canvas 2D) | product owner เลือก — แม่นยำกว่า Matter.js, ไม่ใช้ Phaser เพราะหนัก ~300KB+ gzip ติดตั้งแล้ว **planck 1.5.1** (MIT) แยกเป็น chunk `planck` ~45 KB gzip โหลดเฉพาะตอนเปิด Sumo Push, Escape the Disasters หรือ Tower Stack (Don't Fall และ Hardcore Jumps ใช้ฟิสิกส์เขียนเอง ไม่โหลด Planck) |

## 3. ไม่ใช้ (โดยตั้งใจ)

- **Next.js** — ไม่ได้ใช้ประโยชน์จาก server rendering และ static export ทำให้ PWA ซับซ้อนขึ้น (D-001)
- **Backend / ฐานข้อมูลออนไลน์ / ระบบ auth** — ไม่มีความต้องการ
- **API แบบเสียเงิน** — ไม่มีความต้องการ content ทั้งหมด (คำถาม คำศัพท์ โจทย์วาด) เขียนเองเป็นไฟล์ JSON

## 4. Hosting

- ระหว่างพัฒนา: dev server ของ Vite บนวง LAN สำหรับลองบนมือถือ
- เว็บจริง: GitHub Pages (D-033) ที่ https://bankjaroonwit.github.io/playverse/ deploy อัตโนมัติทุกครั้งที่ push `main` ผ่าน `.github/workflows/pages.yml` (ได้ HTTPS ซึ่ง Service Worker ต้องใช้)
- build สำหรับ Pages ต้องตั้ง `BASE_PATH=/playverse/` · `public/_redirects` เหลือจากแผน Netlify เดิม ไม่มีผลบน Pages
