# Flowchart: Project Access Control

แผนภาพเขียนด้วย Mermaid เปิดดูบน GitHub ได้ทันที ไม่ต้องติดตั้งอะไร
แบ่งเป็น 3 ภาพ รวมครอบคลุมทุกกรณีที่โจทย์กำหนด

| กรณีตามโจทย์ | อยู่ในภาพ |
|---|---|
| Login สำเร็จ / ไม่สำเร็จ | ภาพที่ 1 |
| Logout | ภาพที่ 1 |
| Employee เข้า `/admin` และ Admin เข้า `/employee` | ภาพที่ 2 |
| Employee เปลี่ยน Task ที่ไม่ใช่ของตัวเอง | ภาพที่ 3 |
| Employee เปลี่ยน Task ที่ Done แล้วกลับเป็น To Do | ภาพที่ 3 |

## ภาพที่ 1: Login และ Logout

```mermaid
flowchart TD
    START([เปิดเว็บ]) --> S1{"มี session ที่ login ค้างอยู่ไหม"}
    S1 -- "ไม่มี" --> LOGIN["หน้า Login (/login)"]
    S1 -- "มี" --> ROLE{"role ของผู้ใช้"}

    LOGIN --> L1["ผู้ใช้กรอก username แล้วกดเข้าสู่ระบบ"]
    L1 --> L2["เรียก mock API login และแสดง Loading"]
    L2 --> L3{"มี username นี้ในระบบไหม"}
    L3 -- "ไม่มี (Login ไม่สำเร็จ)" --> L4["แสดงข้อความ error ที่หน้า Login และไม่สร้าง session"]
    L4 --> L1
    L3 -- "มี (Login สำเร็จ)" --> L5["เก็บ user และ role ใน AuthContext และ sessionStorage"]
    L5 --> ROLE

    ROLE -- "admin" --> ADMIN["หน้า Admin (/admin)"]
    ROLE -- "employee" --> EMP["หน้า Employee (/employee)"]

    ADMIN --> OUT["กดปุ่ม Logout"]
    EMP --> OUT
    OUT --> O1["ล้าง user ใน AuthContext และ sessionStorage"]
    O1 --> LOGIN
```

## ภาพที่ 2: Route Guard (เข้า URL ที่ไม่ตรงกับ role)

```mermaid
flowchart TD
    REQ(["ผู้ใช้เข้า URL ใด ๆ ในระบบ"]) --> G1{"login แล้วหรือยัง"}
    G1 -- "ยังไม่ login" --> TOLOGIN["redirect ไป /login"]
    G1 -- "login แล้ว" --> G2{"URL ที่ขอ ตรงกับ role หรือไม่"}

    G2 -- "ตรง (admin เข้า /admin หรือ employee เข้า /employee)" --> SHOW["แสดงหน้านั้น"]
    G2 -- "Employee พยายามเข้า /admin" --> R1["redirect ไป /employee พร้อมข้อความ: ไม่มีสิทธิ์เข้าหน้า Admin"]
    G2 -- "Admin พยายามเข้า /employee" --> R2["redirect ไป /admin พร้อมข้อความ: ไม่มีสิทธิ์เข้าหน้า Employee"]
```

## ภาพที่ 3: การเปลี่ยนสถานะ Task (บังคับกฎที่ชั้น API ไม่ใช่แค่ซ่อนปุ่ม)

```mermaid
flowchart TD
    ACT(["ผู้ใช้สั่งเปลี่ยนสถานะ Task"]) --> A1["เรียก mock API updateStatus (แนบ user ปัจจุบัน) และแสดง Loading"]
    A1 --> A2{"status ที่ขอ เป็น To Do หรือ Done"}
    A2 -- "ไม่ใช่" --> E400["ตอบ 400 Invalid status แสดง error และ UI ไม่เปลี่ยน"]
    A2 -- "ใช่" --> A3{"มี Task นี้ในระบบไหม"}
    A3 -- "ไม่มี" --> E404["ตอบ 404 แสดง error และ UI ไม่เปลี่ยน"]
    A3 -- "มี" --> A4{"role ของผู้ใช้"}

    A4 -- "admin" --> OK["บันทึกสถานะใหม่ (admin เปลี่ยนได้ทุก Task และย้อนกลับได้)"]
    A4 -- "employee" --> B1{"Task เป็นของ employee คนนี้ไหม"}
    B1 -- "ไม่ใช่ของตัวเอง" --> E403["ตอบ 403 แสดง error และ UI ไม่เปลี่ยน"]
    B1 -- "เป็นของตัวเอง" --> B2{"สถานะเดิม Done และขอเปลี่ยนเป็น To Do ไหม"}
    B2 -- "ใช่ (ย้อนกลับ)" --> E409["ตอบ 409 ย้อนกลับไม่ได้ แสดง error และ UI ไม่เปลี่ยน"]
    B2 -- "ไม่ใช่ (To Do เป็น Done)" --> OK

    OK --> LOG["บันทึก audit log"]
    LOG --> UI["UI อัปเดตจาก Task ที่ API ส่งกลับ"]
```
