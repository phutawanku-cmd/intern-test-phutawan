# Intern Test: AI Software Engineer

แบบทดสอบคัดเลือกนักศึกษาฝึกงาน โดย Phutawan Kulachatchai
(เริ่มทำ 13:15 น. ดู `START.md`)

## วิธีรันเว็บแอป (ส่วนที่ 3)

ต้องมี Node.js 18 ขึ้นไป

```bash
cd section-3
npm install
npm run dev
```

เปิดเบราว์เซอร์ที่ URL ที่ขึ้นใน terminal (ปกติคือ http://localhost:5173)

### บัญชีทดสอบ

กรอกเฉพาะ username (ไม่มีรหัสผ่าน ตามโจทย์ที่ให้ตรวจแบบง่าย)

| username | role | หมายเหตุ |
|---|---|---|
| `admin` | admin | เห็นทุกงาน สร้างงานใหม่ได้ |
| `somchai` | employee | มีงานของตัวเอง 3 งาน |
| `malee` | employee | มีงานของตัวเอง 3 งาน |

username ที่ไม่มีในระบบ (เช่น `nobody`) จะแสดงข้อความ error ที่หน้า Login

### ลองทดสอบ route guard

1. ยังไม่ login แล้วเปิด `/admin` หรือ `/employee` -> redirect ไป `/login`
2. login เป็น `somchai` แล้วพิมพ์ URL `/admin` -> redirect กลับ `/employee` พร้อมข้อความแจ้ง
3. login เป็น `admin` แล้วพิมพ์ URL `/employee` -> redirect กลับ `/admin` พร้อมข้อความแจ้ง

ข้อมูลเป็น mock ในหน่วยความจำ รีโหลดหน้าแล้วงานจะกลับเป็นค่าเริ่มต้น (การ login ยังอยู่จนกว่าจะปิดแท็บหรือกด Logout)

## Tech Stack (ส่วนที่ 2.1)

| เครื่องมือ | เหตุผลที่เหมาะกับโจทย์นี้ |
|---|---|
| **React 18 (JavaScript)** | หน้า Admin กับ Employee ต้องอัปเดตรายการทันทีหลังสร้างงานหรือเปลี่ยนสถานะ ซึ่งตรงกับโมเดล state -> UI ของ React และโจทย์ส่วนที่ 4 ก็เป็น React อยู่แล้ว |
| **react-router-dom v6** | โจทย์ต้องมี route guard 3 กรณี (ยังไม่ login / role ไม่ตรง / ผ่าน) พร้อม redirect และส่งข้อความไปหน้าปลายทาง ซึ่ง `<Navigate>` และ `location.state` ทำได้โดยตรง |
| **React Context** | state ที่ต้องแชร์ข้ามหน้ามีชุดเดียวคือ user ที่ login และเปลี่ยนเฉพาะตอน login/logout |
| **Vite** | โจทย์ไม่มี backend จึงไม่ต้องใช้ SSR ของ Next.js และต้อง `npm install` แล้ว `npm run dev` ได้ทันที Vite ตั้งค่าน้อยและเริ่มเร็ว |
| **Mock API ด้วย Promise + setTimeout** | โจทย์กำหนดให้ตรวจ login ผ่านฟังก์ชันจำลอง API และต้องมี loading/error state ผมให้ mock API บังคับกฎสิทธิ์เองด้วย (ตอบ 401/403/404/409) เพื่อให้เปลี่ยนเป็น backend จริงได้โดยไม่ต้องแก้หน้าเว็บ |

เหตุผลของการเลือกอื่น ๆ อยู่ใน `section-1/DECISIONS.md`

## โครงสร้างโปรเจกต์

```
intern-test-phutawan/
├── README.md
├── START.md
├── section-1/
│   ├── flowchart.md       # Mermaid 3 ภาพ (เปิดดูบน GitHub ได้ทันที)
│   └── DECISIONS.md
├── section-2/
│   └── schema.sql         # PostgreSQL: users, projects, tasks, audit_log + indexes
├── section-3/             # เว็บแอป
│   ├── package.json
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                  # กำหนด routes
│       ├── constants.js             # ROLE, STATUS, homePathFor
│       ├── styles.css
│       ├── api/mockApi.js           # mock data + ฟังก์ชันจำลอง API + กฎสิทธิ์
│       ├── context/AuthContext.jsx  # user ที่ login (Context + sessionStorage)
│       ├── components/
│       │   ├── RequireRole.jsx      # route guard
│       │   ├── Notice.jsx           # แสดงข้อความตอน redirect
│       │   └── Header.jsx
│       └── pages/
│           ├── LoginPage.jsx
│           ├── AdminPage.jsx
│           └── EmployeePage.jsx
└── section-4/             # แก้บั๊ก (tasks.js, EmployeePage, BUGS.md)
```

## กฎของระบบ และชั้นที่บังคับ

| กฎ | บังคับที่ |
|---|---|
| ต้อง login ก่อนเข้า `/admin`, `/employee` | `RequireRole` (UX) |
| Admin เข้าได้เฉพาะ `/admin`, Employee เข้าได้เฉพาะ `/employee` | `RequireRole` (UX) |
| Employee เห็นเฉพาะงานของตัวเอง | `listTasks` ใน mock API |
| Employee เปลี่ยนได้เฉพาะงานของตัวเอง และเปลี่ยนได้แค่ To Do -> Done | `updateTaskStatus` ใน mock API (403 / 409) และไม่มีปุ่มย้อนกลับในหน้า |
| เฉพาะ Admin สร้างงานได้ | `createTask` ใน mock API (403) |

## ข้อจำกัดที่รู้

- ข้อมูลอยู่ในหน่วยความจำ ไม่ถาวร
- ไม่มีรหัสผ่านและ token เพราะเป็น mock ตามโจทย์
- Admin เปลี่ยนสถานะงานได้ที่ชั้น API (ตามกฎระบบ) แต่หน้า Admin ไม่มีปุ่มเปลี่ยนสถานะ เพราะโจทย์ส่วนที่ 3 ขอแค่แสดงรายการและสร้างงาน
