# Section 4 — Bug Report

ไฟล์ที่ตรวจ: `tasks.js` (Express + pg) และ `EmployeeTasks.jsx` (React)
เลขบรรทัดในคอลัมน์ "ไฟล์:บรรทัด" อ้างอิง **โค้ดเดิมที่โจทย์ให้มา** (ก่อนแก้) ส่วนไฟล์ในโฟลเดอร์นี้คือเวอร์ชันที่แก้แล้ว

- รหัส `T` = บั๊กใน `tasks.js`, รหัส `E` = บั๊กใน `EmployeeTasks.jsx` (ใช้อ้างอิงข้ามกัน ไม่ใช่ลำดับ)
- ประเภทใช้ 5 ค่า: security / logic / async / validation / UI
- ความรุนแรงใช้ 4 ระดับ: critical / high / medium / low เรียงจากมากไปน้อยในตารางเดียว

วิธีตรวจ: อ่านโค้ด แล้วรันโค้ดเดิมจริงเทียบกับโค้ดที่แก้
- `tasks.js` รันบน PostgreSQL จริง (ใช้ express จำลองเรียก handler โดยตรง) ทั้งเวอร์ชันเดิมและเวอร์ชันแก้
- `EmployeeTasks.jsx` รันใน Chromium (React จำลอง api/Auth) ทั้งเวอร์ชันเดิมและเวอร์ชันแก้

## ตารางบั๊ก (เรียงจากรุนแรงมากไปน้อย)

| # | ไฟล์:บรรทัด | ประเภท | ความรุนแรง | ปัญหา (เกิดอะไร เมื่อไหร่) | วิธีแก้ | วิธีพิสูจน์ |
|---|---|---|---|---|---|---|
| T1 | tasks.js:78–81 | Security | Critical | `DELETE /api/tasks/:id` ไม่ใส่ `authenticate` ทำให้ `req.user` เป็น `undefined` แล้วเงื่อนไข `req.user && ...` เป็น false จึงข้ามการตรวจสิทธิ์ (fail open) ใครก็ลบงานได้ รวมถึงคนไม่ล็อกอิน | ใส่ `authenticate` และตรวจ `req.user.role !== 'admin'` โดยตรง | ยิง DELETE โดยไม่มี token → โค้ดเดิมตอบ 204 และแถวถูกลบจริง; ใช้ token พนักงาน → 204 ลบจริง. โค้ดแก้ตอบ 401 / 403 และแถวยังอยู่ |
| T2 | tasks.js:53 | Logic | Critical | `if (!isAdmin \|\| !isOwner)` ควรเป็น `&&` ตามกติกา "admin หรือเจ้าของแก้ได้" เงื่อนไขเดิมต้องเป็นทั้ง admin และเจ้าของ จึงแทบไม่มีใครผ่าน | `if (!isAdmin && !isOwner)` | PATCH ทุกแบบ (เจ้าของที่เป็นพนักงาน, admin) ได้ 403 ในโค้ดเดิม; โค้ดแก้: เจ้าของ 200, คนอื่น 403, admin 200 |
| T3 | tasks.js:21–23 | Logic | High | ต่อ `AND assigned_to = ...` โดยไม่มี `WHERE` ถ้าไม่ส่ง `projectId` (พนักงานทุกคน) SQL กลายเป็น `SELECT * FROM tasks AND ...` → syntax error → 500 | สะสมเงื่อนไขใน array `conditions` แล้วค่อยต่อ `WHERE ... AND ...` | พนักงานเรียก GET โดยไม่มี projectId → โค้ดเดิม 500 (syntax error near "AND"); โค้ดแก้ได้เฉพาะงานของตัวเอง |
| T4 | tasks.js:66–69 | Async | High | `db.query` ของ audit log ไม่มี `await` และไม่ถูก catch ถ้า insert พัง ผู้ใช้ได้ 200 แต่ไม่มี audit และเกิด unhandledRejection (ใน Node ใหม่อาจทำให้โปรเซสล้ม). อีกทั้ง UPDATE กับ INSERT ไม่เป็น transaction เดียวกัน | รวมเป็นคำสั่งเดียว (CTE: `UPDATE ... RETURNING` แล้ว `INSERT INTO audit_log SELECT ... FROM updated`) ทำให้สำเร็จพร้อมกันหรือล้มพร้อมกัน | บังคับให้ audit insert พัง: โค้ดเดิมตอบ 200 สถานะเปลี่ยนแล้ว + unhandledRejection 1 ครั้ง; โค้ดแก้ตอบ 500 และงานยังเป็น "To Do" |
| E1 | EmployeeTasks.jsx:31–33 | UI | High | แก้ state ตรงๆ (`target.status = 'Done'`) แล้ว `setTasks(tasks)` ส่ง reference เดิม React เห็นว่าไม่เปลี่ยนจึงไม่ re-render หน้าจอไม่อัปเดตจนกว่า poll รอบถัดไป | อัปเดตแบบ immutable: `setTasks(prev => prev.map(...{...t, status:'Done'}))` | กดปุ่ม Done แล้ว (ก่อน server ตอบ) → โค้ดเดิมยังแสดง "To Do"; โค้ดแก้แสดง "Done" ทันที |
| E2 | EmployeeTasks.jsx:35–39 | Logic | High | ถ้า API ล้มเหลว มีแค่ตั้งข้อความ error ไม่คืนสถานะ หน้าจอโชว์ Done ทั้งที่ server ไม่ได้บันทึก (ข้อมูลหลอกผู้ใช้) | optimistic update + rollback เป็น `previousStatus` ใน catch | จำลอง server ปฏิเสธ → โค้ดเดิมแถวยังเป็น Done; โค้ดแก้กลับเป็น To Do + โชว์ error |
| E3 | EmployeeTasks.jsx:20–24 | Async | High | `setInterval` ไม่ถูก `clearInterval` ใน cleanup → ออกจากหน้าแล้วยังยิง API ทุก 10 วินาทีต่อไป และ setState บน component ที่ unmount; token เปลี่ยน/เข้าหน้าใหม่ก็สร้าง timer ซ้อน | `return () => { cancelled = true; clearInterval(timer); }` | จับ interval 10 วิ: ก่อน unmount 1 ตัว, หลัง unmount โค้ดเดิมยังทำงาน 1 ตัว, โค้ดแก้ 0 |
| T6 | tasks.js:9–10, 25 | Validation | Medium | `page` ไม่ตรวจ: `page=0` → OFFSET ติดลบ, `page=abc` → `NaN` ลง SQL → 500 | `toPositiveInt` (ยอมเฉพาะจำนวนเต็มบวก ≤ 9 หลัก) ไม่ผ่าน → 400 | page=0 → "OFFSET must not be negative" 500; page=abc → 500. โค้ดแก้ 400 |
| T5 | tasks.js:83–84 | Validation | Medium | DELETE ไม่มี try/catch, ไม่ตรวจว่ามีแถวจริงไหม (id ไม่มีอยู่ก็ตอบ 204), id ไม่ใช่ตัวเลขทำให้ query พัง | validate id → 400, ตรวจ `rowCount === 0` → 404, ครอบ try/catch → 500 | id=abc → handler throw (ไม่มีใคร catch); id ที่ไม่มี → 204. โค้ดแก้ 400 / 404 |
| E4 | EmployeeTasks.jsx:22 | Async | Medium | poll ไม่มี catch และเขียนทับ state ทันที: ถ้า poll เริ่มก่อนกดบันทึกแล้วตอบหลัง ข้อมูลเก่า (To Do) จะทับค่า optimistic; ผลตอบกลับที่มาช้ากว่าก็ทับของใหม่ได้ | เก็บ `fetchSeq` ทิ้งผลเก่า, ข้าม poll ขณะมีคำขอบันทึกค้าง (`savingCount`), ใส่ try/catch | ยิง poll (ข้อมูลเก่า) ระหว่างบันทึกค้าง → โค้ดเดิมแถวกลับเป็น To Do; โค้ดแก้ยังเป็น Done |
| E5 | EmployeeTasks.jsx:12–18 | UI | Medium | โหลดครั้งแรกไม่มี catch ถ้าล้ม `loading` ค้างเป็น "กำลังโหลด..." ตลอดไป ไม่มี error และ deps `[]` ไม่สนใจ `token` | try/catch + `finally(setLoading(false))` + แยก `loadError`, deps `[token]` | จำลอง getTasks ล้ม → โค้ดเดิมค้าง "กำลังโหลด..." และไม่มีข้อความ error; โค้ดแก้เลิกโหลดและโชว์ error |
| E6 | EmployeeTasks.jsx:57–58 | UI | Medium | ปุ่มไม่ถูก disable ขณะบันทึก กดรัวส่ง PATCH ซ้ำ ทำให้ audit_log ซ้ำ | ปุ่ม `disabled` + `savingSet` (ref) กันกดซ้ำแม้อยู่ใน tick เดียวกัน | กด 2 ครั้งติด: โค้ดเดิมเรียก `updateStatus` 2 ครั้ง; โค้ดแก้ 1 ครั้ง |
| T8 | tasks.js:16–19, 36 | Validation | Low | `projectId=abc` ถูกส่งเข้า Postgres เป็น integer → error 500 ที่ควรเป็น 400; `:id` เป็น `NaN` ในจุดเดียวกัน | validate ด้วย `toPositiveInt` → 400 | projectId=abc และ PATCH id=abc → 500 ในโค้ดเดิม; โค้ดแก้ 400 |
| T9 | tasks.js:71 | Logic | Low | ตอบ `{ ...task, status }` เป็นแถวเดิมก่อน UPDATE ทำให้ `updated_at` เก่า (ไม่ตรงกับ DB) | ใช้แถวจาก `RETURNING *` | ทำ: Employee เจ้าของงานที่ `updated_at` เป็นเมื่อวาน ส่ง PATCH เป็น Done แล้วเทียบ `task.updated_at` ในคำตอบกับแถวใน DB → โค้ดเดิมได้: คำตอบยังเป็นเวลาเก่า ไม่ตรง DB → ที่ถูกต้องคือ: ตรงกับ DB (เวลาปัจจุบัน) |
| T10 | tasks.js:25 | Logic | Low | `ORDER BY created_at DESC` ไม่มีตัวตัดสิน ถ้า created_at ซ้ำ การแบ่งหน้าอาจซ้ำ/ตกหล่น | `ORDER BY created_at DESC, id DESC` | ทำ: สร้างงาน 25 งานที่มี `created_at` เท่ากันแล้วเรียก `page=1` กับ `page=2` → โค้ดเดิมได้: ลำดับแถวที่ค่าเท่ากันไม่การันตี อาจเห็นงานซ้ำหรือขาดข้ามหน้า → ที่ถูกต้องคือ: เรียงตาม `id DESC` ต่อท้าย ได้ผลเดิมทุกครั้ง ไม่ซ้ำไม่ขาด |
| E7 | EmployeeTasks.jsx:54–55 | UI | Low | `key={i}` (index) ทำให้ React จับคู่แถวผิดเมื่อรายการเปลี่ยนลำดับ/กรอง | `key={t.id}` | ทำ: กด Done แถวแรก แล้วให้ poll ใส่งานใหม่บนสุดของรายการระหว่างรอ → โค้ดเดิมได้: `key={i}` ทำให้ React เอาสถานะของแถวเดิม (เช่น ปุ่ม disabled) ไปผูกกับงานคนละงาน → ที่ถูกต้องคือ: `key={t.id}` สถานะติดกับงานเดิมเสมอ |
| E8 | EmployeeTasks.jsx:37–39 | UI | Low | error ไม่ถูกล้างเมื่อกดใหม่ และข้อความตายตัว ไม่บอกสาเหตุ | `setActionError('')` ก่อนบันทึก และใช้ `e.message` | ทำ: ทำให้การกด Done ล้มหนึ่งครั้ง แล้วกด Done งานอื่นให้สำเร็จ → โค้ดเดิมได้: ข้อความ 'อัปเดตไม่สำเร็จ' ยังค้างบนจอและไม่บอกสาเหตุ → ที่ถูกต้องคือ: ข้อความถูกล้างเมื่อกดใหม่ และแสดงเหตุผลจาก server |
| E9 | EmployeeTasks.jsx:9 | UI | Low | `loading` เริ่มเป็น `false` จึงเห็นรายการว่างวาบหนึ่งก่อนโหลด | เริ่มเป็น `true` | ทำ: เปิดหน้าตอน API ตอบช้า (เช่น 2 วินาที) → โค้ดเดิมได้: ช่วงแรกเห็นรายการว่างโดยไม่มี 'กำลังโหลด...' เพราะ `loading` เริ่มเป็น false → ที่ถูกต้องคือ: เห็น 'กำลังโหลด...' ตั้งแต่ครั้งแรกที่วาดหน้า |

## จุดที่สงสัย

ดูเหมือนบั๊กแต่ตรวจแล้วถูกต้อง หรือเป็นความเสี่ยงที่รับไว้ พร้อมเหตุผล

- **tasks.js:22, 25 (ต่อ `req.user.id`, `PAGE_SIZE`, `offset` ลงใน SQL ตรงๆ)** ดูเหมือน SQL injection แต่ตอนนี้ยัง inject ไม่ได้จริง เพราะ `req.user.id` มาจาก `authenticate` ซึ่งโจทย์ระบุว่าถูกต้อง (ผู้เรียกแก้ค่าไม่ได้) และ `offset` คำนวณจากเลข จึงพิสูจน์เชิงพฤติกรรมไม่ได้ จึงไม่นับเป็นบั๊ก แต่เป็นรูปแบบเสี่ยง ผมแก้ให้ทุกค่าไปทาง `$n` (parameterized) เป็นการป้องกันไว้ก่อน
- **tasks.js:57** เงื่อนไข `!isAdmin && Done && To Do → 409` ถูกต้องแล้ว เพียงแต่โค้ดเดิมไปไม่ถึงเพราะบั๊ก T2
- **tasks.js:18** `$${params.length}` ในเทมเพลตสตริงให้ผลเป็น `$1` ถูกต้อง
- **tasks.js:37** destructure `req.body` นอก try: `express.json()` ให้ `{}` ถ้าไม่มี body จึงไม่ crash (เวอร์ชันแก้ใช้ `req.body ?? {}` เผื่อไว้)
- **tasks.js:51** `===` เทียบ id อาจพลาดถ้า driver คืน BIGINT เป็น string (node-pg ทำแบบนี้กับ BIGINT) → เวอร์ชันแก้ใช้ `Number()` ทั้งสองข้าง
- **tasks.js:44–59** อ่านแล้วค่อยเขียน (TOCTOU) ระหว่างสองขั้นมีคนแก้ได้ ผลกระทบต่ำเพราะการเปลี่ยนเป็น Done ซ้ำไม่ทำให้ข้อมูลเสีย จึงรับความเสี่ยงไว้
- **EmployeeTasks.jsx:26–28** กรองงานตาม `user.id` ฝั่ง client เป็นการป้องกันเสริม (server กรองอยู่แล้ว ดู T3) เวอร์ชันแก้ใช้ `Number()` เทียบเผื่อ id เป็น string
- **EmployeeTasks.jsx:44–48** `<option>` ไม่มี `value` ใช้ได้ เพราะ value ถอยไปเป็นข้อความ (All / To Do / Done) ตรงกับสถานะ

## หมายเหตุเรื่องการตรวจ

ทดสอบ `tasks.js` กับ PostgreSQL จริงและ `EmployeeTasks.jsx` ในเบราว์เซอร์จำลองแล้ว แต่ใช้ api/Auth จำลอง ไม่ได้ต่อกับ backend จริงของระบบ (โจทย์ไม่ได้ให้มา)
