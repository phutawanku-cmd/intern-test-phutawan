const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticate } = require('../middleware/auth');
const ALLOWED_STATUSES = ['To Do', 'Done'];
const PAGE_SIZE = 20;

// รับเฉพาะจำนวนเต็มบวก (ตัวเลขล้วน ไม่เกิน 9 หลัก) นอกนั้นคืน null
// ใช้กับ :id, projectId, page เพื่อกันค่าแปลก ๆ ที่ทำให้ query พัง (NaN, ติดลบ, 'abc', array)
function toPositiveInt(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value);
  if (!/^\d{1,9}$/.test(text)) return null;
  const n = Number(text);
  return n > 0 ? n : null;
}

const isBlank = (value) => value === undefined || value === '';

router.get('/api/tasks', authenticate, async (req, res) => {
  const { projectId, page } = req.query;

  const pageNumber = isBlank(page) ? 1 : toPositiveInt(page);
  if (pageNumber === null) {
    return res.status(400).json({ message: 'Invalid page' });
  }

  const projectIdNumber = isBlank(projectId) ? null : toPositiveInt(projectId);
  if (!isBlank(projectId) && projectIdNumber === null) {
    return res.status(400).json({ message: 'Invalid projectId' });
  }

  try {
    // สร้างเงื่อนไขเป็น array แล้วค่อยต่อด้วย WHERE ... AND ... ครั้งเดียว
    // และส่งค่าทุกตัวผ่าน params ($1, $2, ...) ไม่ต่อสตริงเข้า SQL
    const conditions = [];
    const params = [];

    if (projectIdNumber !== null) {
      params.push(projectIdNumber);
      conditions.push(`project_id = $${params.length}`);
    }

    if (req.user.role !== 'admin') {
      params.push(req.user.id);
      conditions.push(`assigned_to = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    params.push(PAGE_SIZE);
    const limitParam = `$${params.length}`;
    params.push((pageNumber - 1) * PAGE_SIZE);
    const offsetParam = `$${params.length}`;

    // id DESC เป็นตัวตัดสินเมื่อ created_at เท่ากัน ทำให้การแบ่งหน้าไม่ซ้ำ/ไม่ตกหล่น
    const sql =
      `SELECT * FROM tasks ${where} ` +
      `ORDER BY created_at DESC, id DESC LIMIT ${limitParam} OFFSET ${offsetParam}`;

    const result = await db.query(sql, params);
    return res.status(200).json({ tasks: result.rows, page: pageNumber });
  } catch (err) {
    console.error('GET /api/tasks failed:', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

router.patch('/api/tasks/:id/status', authenticate, async (req, res) => {
  const taskId = toPositiveInt(req.params.id);
  if (taskId === null) {
    return res.status(400).json({ message: 'Invalid task id' });
  }

  const { status } = req.body ?? {};
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  try {
    const { rows } = await db.query('SELECT * FROM tasks WHERE id = $1', [taskId]);
    const task = rows[0];
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const isAdmin = req.user.role === 'admin';
    // Number() กันกรณีไดรเวอร์ DB คืน id เป็น string (เช่น BIGINT ของ node-pg)
    const isOwner = Number(task.assigned_to) === Number(req.user.id);

    // ต้องเป็น Admin หรือเจ้าของงาน อย่างใดอย่างหนึ่งก็พอ (เดิมใช้ || ทำให้ต้องเป็นทั้งสองอย่าง)
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: 'No permission to edit this task' });
    }

    // Employee ย้อน Done -> To Do ไม่ได้ (Admin ย้อนได้)
    if (!isAdmin && task.status === 'Done' && status === 'To Do') {
      return res.status(409).json({ message: 'Cannot reopen a finished task' });
    }

    // อัปเดตสถานะ + เขียน audit_log ใน statement เดียว: สำเร็จพร้อมกันหรือล้มพร้อมกัน
    // และได้แถวที่ถูกบันทึกจริงกลับมา (รวม updated_at ใหม่)
    const { rows: updatedRows } = await db.query(
      `WITH updated AS (
         UPDATE tasks SET status = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *
       ), logged AS (
         INSERT INTO audit_log (task_id, user_id, action)
         SELECT id, $3, $4 FROM updated
       )
       SELECT * FROM updated`,
      [status, taskId, req.user.id, `status:${status}`]
    );

    const updated = updatedRows[0];
    if (!updated) {
      // งานถูกลบระหว่างที่เราตรวจสิทธิ์อยู่
      return res.status(404).json({ message: 'Task not found' });
    }

    return res.status(200).json({ task: updated });
  } catch (err) {
    console.error('PATCH /api/tasks/:id/status failed:', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

router.delete('/api/tasks/:id', authenticate, async (req, res) => {
  // ปฏิเสธไว้ก่อน (fail closed): ไม่ใช่ admin = 403 เสมอ
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }

  const taskId = toPositiveInt(req.params.id);
  if (taskId === null) {
    return res.status(400).json({ message: 'Invalid task id' });
  }

  try {
    const result = await db.query('DELETE FROM tasks WHERE id = $1', [taskId]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Task not found' });
    }
    return res.status(204).end();
  } catch (err) {
    console.error('DELETE /api/tasks/:id failed:', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
