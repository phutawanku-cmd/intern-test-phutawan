import { ROLE, STATUS } from '../constants.js';

// ============================================================
// Mock API: จำลอง backend ด้วย Promise + setTimeout
// - ข้อมูลทั้งหมดอยู่ในหน่วยความจำ (รีโหลดหน้าแล้วกลับเป็นค่าเริ่มต้น)
// - กฎสิทธิ์ถูกบังคับที่นี่ (ตอบ 401/403/404/409) ไม่ใช่แค่ซ่อนปุ่มที่หน้าเว็บ
// - ทุกฟังก์ชันรับ actorId (id ของผู้เรียก) แล้วดู role จากข้อมูลของ API เอง
//   ไม่เชื่อ role ที่ฝั่งหน้าเว็บส่งมา
// ============================================================

const LATENCY_MS = 600;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const delay = (ms = LATENCY_MS) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------- Mock data ----------------

const users = [
  { id: 1, username: 'admin', displayName: 'Alice (Admin)', role: ROLE.ADMIN },
  { id: 2, username: 'somchai', displayName: 'Somchai', role: ROLE.EMPLOYEE },
  { id: 3, username: 'malee', displayName: 'Malee', role: ROLE.EMPLOYEE },
];

const tasks = [
  { id: 1, title: 'ออกแบบหน้า Login', status: STATUS.DONE, assignedTo: 2, createdBy: 1, createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z' },
  { id: 2, title: 'เขียนฟังก์ชันดึงรายการงาน', status: STATUS.TODO, assignedTo: 2, createdBy: 1, createdAt: '2026-12-02T09:00:00.000Z', updatedAt: '2026-12-02T09:00:00.000Z' },
  { id: 3, title: 'ทำหน้า Dashboard สรุปงาน', status: STATUS.TODO, assignedTo: 3, createdBy: 1, createdAt: '2026-12-03T09:00:00.000Z', updatedAt: '2026-12-03T09:00:00.000Z' },
  { id: 4, title: 'เขียนเอกสาร README', status: STATUS.TODO, assignedTo: 3, createdBy: 1, createdAt: '2026-12-04T09:00:00.000Z', updatedAt: '2026-12-04T09:00:00.000Z' },
  { id: 5, title: 'ตรวจ schema ฐานข้อมูล', status: STATUS.TODO, assignedTo: 2, createdBy: 1, createdAt: '2026-12-05T09:00:00.000Z', updatedAt: '2026-12-05T09:00:00.000Z' },
  { id: 6, title: 'เตรียมข้อมูลสำหรับเดโม', status: STATUS.DONE, assignedTo: 3, createdBy: 1, createdAt: '2026-12-06T09:00:00.000Z', updatedAt: '2026-12-07T10:00:00.000Z' },
];

let nextTaskId = tasks.length + 1;

// จำลองตาราง audit_log: บันทึกทุกครั้งที่เปลี่ยนสถานะสำเร็จ
const auditLog = [];

// ---------------- helpers ----------------

function toUserDto({ id, username, displayName, role }) {
  return { id, username, displayName, role };
}

// คืนสำเนา (ไม่ส่ง object จริงออกไป กันหน้าเว็บแก้ข้อมูลของ API ตรง ๆ)
// และเติมชื่อผู้รับผิดชอบ เหมือนการ JOIN ตาราง users
function toTaskDto(task) {
  const assignee = users.find((u) => u.id === task.assignedTo);
  return { ...task, assignedToName: assignee ? assignee.displayName : 'ไม่ทราบ' };
}

function getActor(actorId) {
  const actor = users.find((u) => u.id === actorId);
  if (!actor) {
    throw new ApiError(401, 'ไม่พบผู้ใช้ กรุณาเข้าสู่ระบบใหม่');
  }
  return actor;
}

// ---------------- API ----------------

export async function login(username) {
  await delay();
  const name = String(username ?? '').trim().toLowerCase();
  if (!name) {
    throw new ApiError(400, 'กรุณากรอก username');
  }
  const user = users.find((u) => u.username === name);
  if (!user) {
    throw new ApiError(401, `ไม่พบ username "${name}" ในระบบ`);
  }
  return toUserDto(user);
}

// Admin เห็นทุก task / Employee เห็นเฉพาะที่ตัวเองได้รับมอบหมาย
export async function listTasks(actorId) {
  await delay();
  const actor = getActor(actorId);
  const visible =
    actor.role === ROLE.ADMIN ? tasks : tasks.filter((t) => t.assignedTo === actor.id);
  return [...visible].sort((a, b) => b.id - a.id).map(toTaskDto);
}

// รายชื่อพนักงานสำหรับ dropdown เลือกผู้รับผิดชอบ (Admin เท่านั้น)
export async function listEmployees(actorId) {
  await delay();
  const actor = getActor(actorId);
  if (actor.role !== ROLE.ADMIN) {
    throw new ApiError(403, 'เฉพาะ Admin เท่านั้น');
  }
  return users.filter((u) => u.role === ROLE.EMPLOYEE).map(toUserDto);
}

export async function createTask(actorId, { title, assignedTo }) {
  await delay();
  const actor = getActor(actorId);
  if (actor.role !== ROLE.ADMIN) {
    throw new ApiError(403, 'เฉพาะ Admin เท่านั้นที่สร้างงานได้');
  }

  const cleanTitle = String(title ?? '').trim();
  if (!cleanTitle) {
    throw new ApiError(400, 'กรุณากรอกชื่องาน');
  }
  if (cleanTitle.length > 200) {
    throw new ApiError(400, 'ชื่องานยาวเกิน 200 ตัวอักษร');
  }

  const assignee = users.find(
    (u) => u.id === Number(assignedTo) && u.role === ROLE.EMPLOYEE
  );
  if (!assignee) {
    throw new ApiError(400, 'ผู้รับผิดชอบไม่ถูกต้อง (ต้องเป็นพนักงาน)');
  }

  const now = new Date().toISOString();
  const task = {
    id: nextTaskId++,
    title: cleanTitle,
    status: STATUS.TODO,
    assignedTo: assignee.id,
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
  };
  tasks.push(task);
  return toTaskDto(task);
}

// ลำดับตรวจสอบตรงกับ flowchart ภาพที่ 3
export async function updateTaskStatus(actorId, taskId, status) {
  await delay();
  const actor = getActor(actorId);

  if (status !== STATUS.TODO && status !== STATUS.DONE) {
    throw new ApiError(400, 'สถานะไม่ถูกต้อง');
  }

  const task = tasks.find((t) => t.id === Number(taskId));
  if (!task) {
    throw new ApiError(404, 'ไม่พบงานนี้');
  }

  if (actor.role === ROLE.EMPLOYEE) {
    if (task.assignedTo !== actor.id) {
      throw new ApiError(403, 'ไม่มีสิทธิ์แก้ไขงานของคนอื่น');
    }
    if (task.status === STATUS.DONE && status === STATUS.TODO) {
      throw new ApiError(409, 'งานที่เสร็จแล้วไม่สามารถย้อนกลับเป็น To Do ได้');
    }
  }
  // Admin เปลี่ยนได้ทุก task และย้อนกลับได้

  task.status = status;
  task.updatedAt = new Date().toISOString();
  auditLog.push({
    taskId: task.id,
    userId: actor.id,
    action: `status:${status}`,
    createdAt: task.updatedAt,
  });

  return toTaskDto(task);
}
