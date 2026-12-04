# PROJECT OVERVIEW

## 1. ตัวตนของโปรดักต์

- **ชื่อ:** PLAYVERSE
- **Tagline:** ONE PHONE. MANY PLAYERS. TOTAL CHAOS.
- **ประเภท:** Mobile-first Web Game Hub / Local Party Gaming Platform
- **หลักการสุดท้าย:** ที่ที่คนรวมตัวกันรอบมือถือเครื่องเดียวแล้วสนุกด้วยกัน — เข้าใจง่าย เริ่มเร็ว ตลก แข่งได้เมื่ออยากแข่ง คาดเดาไม่ได้แต่ยังยุติธรรม

ประสบการณ์หลัก 3 แบบ (เรียงตามความสำคัญ):

1. **Party & Friends** — ตัวตนหลักของโปรดักต์
2. **Competitive** — คะแนน ทัวร์นาเมนต์ ความสำเร็จ (achievements)
3. **Casual & Chaos** — เกมสั้น ตลก คาดเดาไม่ได้

ต้องไม่รู้สึกเหมือนแคตตาล็อกเกมทั่วไป

## 2. ข้อกำหนดที่ห้ามเปลี่ยน

| หัวข้อ | ข้อกำหนด |
|---|---|
| แพลตฟอร์ม | เว็บแอปบนเบราว์เซอร์, mobile-first, รองรับเดสก์ท็อป, responsive, PWA, สัมผัสเป็นหลัก |
| ธีม | Light theme เป็นค่าเริ่มต้น |
| ภาษา | ไทย (หลัก) และอังกฤษ — ดู [DECISIONS.md](DECISIONS.md) D-002 |
| ผู้เล่น | เล่นคนเดียวได้ และเล่นหลายคน 2–8 คน **บนมือถือเครื่องเดียว** แต่ละเกมกำหนดช่วงจำนวนผู้เล่นต่อโหมดเอง |
| โหมด | Pass & Play (ผลัดตา), Same-screen (พร้อมกันบนจอเดียว), Hybrid |
| ห้ามมี | Online matchmaking, ห้องออนไลน์, sync ระยะไกล, บัญชีบังคับ |
| ออฟไลน์ | หลังแคชแอปแล้ว การเล่นหลักต้องไม่ต้องใช้อินเทอร์เน็ต |
| แนวจอ | ทั้งแนวตั้งและแนวนอน — **แต่ละเกมประกาศแนวที่รองรับเอง** |
| คลังเกม | 20 เกมที่ต่างกันจริงในรุ่นแรก (+ เกมที่ 21–23 ที่ product owner ขอเพิ่ม: ไพ่ Ohana, ทายเพลงจากเสียง, ทายเพลงจากเนื้อร้อง) และเพิ่มเกมได้โดยไม่ต้องแก้แกนกลาง |

## 3. ประสบการณ์หลักของแพลตฟอร์ม

**A. Party & Friends:** ตั้งผู้เล่นได้เร็ว, ผู้เล่นขาจร (guest), ชื่อ/อวาตาร์/สีประจำตัว, หน้าส่งมือถือระหว่างตา, การควบคุมบนจอเดียวกัน, รีแมตช์ทันที, ปาร์ตี้หลายเกมต่อเนื่อง

**B. Competitive:** ตารางคะแนน, high score ต่อเกม, ประวัติการเล่น, โหมดทัวร์นาเมนต์, คะแนนรวมข้ามเกม, achievements, ประกาศผู้ชนะ

**C. Casual & Chaos:** Instant Play, สุ่มเกม, Daily Challenge, ตัวปรับกติกาแบบสุ่ม (modifiers), เกมสั้น, เริ่มใหม่ง่าย, หาเกมตามหมวดได้

## 4. คลังเกม 20 เกม

ตารางด้านล่างคือ **ร่างเบื้องต้น** ของโหมดและแนวจอ ค่าจริงจะยืนยันตอนออกแบบกติกาของแต่ละเกม และบันทึกไว้ใน manifest ของเกมนั้น ช่วงจำนวนผู้เล่นแบบ same-screen ต้องไม่เกินเพดานใน [LOCAL_MULTIPLAYER.md](LOCAL_MULTIPLAYER.md)

| # | เกม | หมวด | แก่นการเล่น | โหมดที่คาดไว้ (ร่าง) | แนวจอ (ร่าง) |
|---|---|---|---|---|---|
| 1 | Sumo Push | Chaos & Physics | ควบคุมตัวละครฟิสิกส์ที่คุมยาก | Solo, Same-screen | แนวนอน |
| 2 | Don't Fall | Chaos & Physics | พื้นแตกห้ามตกไปเรื่อย ๆ เอาตัวรอด | Solo, Same-screen | แนวนอน |
| 3 | Jump & Duck Run | Chaos & Physics | อุปสรรคสุ่ม วัดรีเฟล็กซ์ | Solo, Pass & Play | ทั้งสองแนว |
| 4 | Tower Stack | Chaos & Physics | ซ้อนของให้สมดุล | Solo, Pass & Play | แนวตั้ง |
| 5 | Draw & Guess | Party & Social | ผลัดกันวาด คนอื่นทาย | Hybrid | แนวตั้ง |
| 6 | Quiz Battle | Party & Social | ควิซ จับเวลา + modifiers ตลก ๆ | Same-screen, Pass & Play | ทั้งสองแนว |
| 7 | Spot the Liar | Party & Social | หลอกกัน ทาย จับโกหก | Pass & Play / Hybrid | แนวตั้ง |
| 8 | Pass the Bomb | Party & Social | ส่งมือถือต่อกันแข่งกับเวลา | Pass & Play | แนวตั้ง |
| 9 | Fastest Tap | Skill & Reflex | วัดเวลาตอบสนอง | Solo, Same-screen, Pass & Play | ทั้งสองแนว |
| 10 | Tap the Target | Skill & Reflex | แตะเป้าให้แม่นในเวลาจำกัด | Solo, Pass & Play | ทั้งสองแนว |
| 11 | Dodge the Rocks | Skill & Reflex | หลบสิ่งกีดขวาง เอาตัวรอด | Solo, Pass & Play | แนวตั้ง |
| 12 | Stack the Cake | Skill & Reflex | ซ้อนให้ตรงด้วยจังหวะ | Solo, Pass & Play | แนวตั้ง |
| 13 | Make the Sum | Brain & Puzzle | รวมตัวเลข ไต่ high score | Solo, Pass & Play | แนวตั้ง |
| 14 | Match the Pairs | Brain & Puzzle | จับคู่การ์ดความจำ ผลัดตา | Solo, Pass & Play | ทั้งสองแนว |
| 15 | Unscramble | Brain & Puzzle | เรียงคำใหม่แข่งกับเวลา | Solo, Pass & Play | แนวตั้ง |
| 16 | Trick Questions | Brain & Puzzle | ปริศนาตรรกะ คำใบ้หลอก | Solo, Pass & Play | แนวตั้ง |
| 17 | Escape the Disasters | Weird & Random | เหตุการณ์สุ่ม กติกาเปลี่ยนกลางเกม | Solo, Same-screen | แนวนอน |
| 18 | Pick the Safe Door | Weird & Random | เลือกผิดครั้งเดียวจบ | Solo, Pass & Play | แนวตั้ง |
| 19 | Hardcore Jumps | Weird & Random | platformer ยากแบบแม่นยำ | Solo, Pass & Play | แนวนอน |
| 20 | Coin Tapper | Weird & Random | กดสะสม อัปเกรด modifiers วุ่นวาย | Solo, Pass & Play (D-030) | แนวตั้ง |
| 21 | ไพ่ Ohana (Ohana Cards) | Card Games (หมวดใหม่) | วงไพ่ A–K บทลงโทษต่อใบ ไพ่ 9 เป็นมินิเกม (เพิ่มภายหลัง, D-035) | Pass & Play (มือถือกลางวง) | แนวตั้ง |
| 22 | ทายเพลงจากเสียง (Guess the Song: Audio) | Music Games (หมวดใหม่) | เพลงฮิตเล่นไม่กี่วิ แย่งทายชื่อเพลง (D-036) | Solo, Pass & Play (มือถือกลางวง) | แนวตั้ง |
| 23 | ทายเพลงจากเนื้อร้อง (Guess the Song: Lyrics) | Music Games | ดีเจพูดเนื้อเพลงห้ามมีทำนอง แย่งทาย (D-036) | Pass & Play (ดีเจ) | แนวตั้ง |

ข้อกำหนดของทุกเกม: ต้องมี gameplay loop กติกา การให้คะแนน feedback และความน่าเล่นซ้ำเป็นของตัวเอง ห้ามเป็น placeholder ห้ามเป็นเกมเดียวกันที่แค่เปลี่ยนหน้าตา

ข้อควรระวังเรื่องความคล้าย: Make the Sum (แนวรวมตัวเลข) และ Stack the Cake (แนวซ้อนตึก) เป็นกลไกแนวเกมทั่วไปที่ใช้ได้ แต่ต้องมีหน้าตา กติกาพิเศษ และเอกลักษณ์ของตัวเอง ไม่ลอกงานภาพหรือเลย์เอาต์ของเกมใดเกมหนึ่ง

## 5. นอกขอบเขต (รุ่นแรก)

- การเล่นออนไลน์ทุกรูปแบบ
- Backend, ระบบบัญชี, cloud sync
- การซื้อในแอปหรือโฆษณา
