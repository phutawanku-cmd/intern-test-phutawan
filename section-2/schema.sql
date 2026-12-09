-- ============================================================
-- schema.sql : ระบบจัดการ Task และสิทธิ์การเข้าถึง (PostgreSQL)
-- ออกแบบสำหรับระบบจริง ไม่ใช่ mock
-- ============================================================

-- ------------------------------------------------------------
-- users: ผู้ใช้ทุกคน แยกสิทธิ์ด้วยคอลัมน์ role
-- ------------------------------------------------------------
CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username      VARCHAR(50)  NOT NULL UNIQUE,   -- UNIQUE สร้าง index ให้เอง ใช้ตอน login
    display_name  VARCHAR(100) NOT NULL,
    password_hash TEXT         NOT NULL,          -- เก็บเฉพาะ hash ห้ามเก็บรหัสผ่านจริง
    role          VARCHAR(10)  NOT NULL
                  CHECK (role IN ('admin', 'employee')),
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,  -- ปิดบัญชีแทนการลบ เพื่อรักษาประวัติ task
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- projects: Admin เป็นผู้สร้าง
-- ------------------------------------------------------------
CREATE TABLE projects (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    description TEXT,
    created_by  BIGINT       NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- tasks: งานภายใต้ project มอบหมายให้ employee 1 คน
-- ------------------------------------------------------------
CREATE TABLE tasks (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id  BIGINT       NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title       VARCHAR(200) NOT NULL,
    status      VARCHAR(10)  NOT NULL DEFAULT 'To Do'
                CHECK (status IN ('To Do', 'Done')),    -- สถานะมีแค่ 2 ค่าตามกฎของระบบ
    assigned_to BIGINT       NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_by  BIGINT       NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (char_length(btrim(title)) > 0)               -- กันชื่อ task ว่าง
);

-- หมายเหตุ: ฐานข้อมูลบังคับไม่ได้ง่าย ๆ ว่า assigned_to ต้องเป็น role employee
-- และ employee ย้อน Done -> To Do ไม่ได้ กฎสองข้อนี้บังคับที่ชั้น API
-- (ดู section-4/tasks.js) ถ้าต้องการบังคับที่ DB ด้วยให้ใช้ trigger

-- ------------------------------------------------------------
-- audit_log: บันทึกทุกครั้งที่เปลี่ยนสถานะสำเร็จ
-- ------------------------------------------------------------
CREATE TABLE audit_log (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    task_id     BIGINT       NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id     BIGINT       NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action      VARCHAR(50)  NOT NULL,   -- เช่น 'status:Done'
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES (ระบุว่ารองรับ query ไหน)
-- ============================================================

-- 1) หน้า Employee: ดู task ของตัวเอง กรองตามสถานะ เรียงใหม่ไปเก่า
--    SELECT * FROM tasks
--    WHERE assigned_to = $1 AND status = $2
--    ORDER BY created_at DESC LIMIT 20 OFFSET $3;
--    (ถ้าไม่กรองสถานะ ก็ใช้ prefix assigned_to ได้)
CREATE INDEX idx_tasks_assignee_status_created
    ON tasks (assigned_to, status, created_at DESC);

-- 2) หน้า Admin: ดู task ทั้งหมดของ project เรียงใหม่ไปเก่า แบ่งหน้า
--    SELECT * FROM tasks
--    WHERE project_id = $1
--    ORDER BY created_at DESC LIMIT 20 OFFSET $2;
CREATE INDEX idx_tasks_project_created
    ON tasks (project_id, created_at DESC);

-- 3) ดูประวัติการเปลี่ยนสถานะของ task หนึ่ง
--    SELECT * FROM audit_log WHERE task_id = $1 ORDER BY created_at DESC;
CREATE INDEX idx_audit_task_created
    ON audit_log (task_id, created_at DESC);

-- 4) ลบ/แก้ผู้ใช้ แล้ว DB ต้องเช็ก FK ใน projects.created_by:
--    ไม่มี index จะ scan ทั้งตาราง
CREATE INDEX idx_projects_created_by
    ON projects (created_by);

-- login: SELECT ... FROM users WHERE username = $1
-- ใช้ unique index ของ users.username ที่สร้างอัตโนมัติ ไม่ต้องสร้างเพิ่ม
