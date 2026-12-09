import { useCallback, useEffect, useState } from 'react';
import * as api from '../api/mockApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { STATUS } from '../constants.js';
import Header from '../components/Header.jsx';
import Notice from '../components/Notice.jsx';

export default function AdminPage() {
  const { user } = useAuth();

  // รายการงานและพนักงาน มาจาก mock API ทั้งคู่ (API เป็นแหล่งความจริง)
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  // state ของฟอร์มสร้างงาน
  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const [taskList, employeeList] = await Promise.all([
          api.listTasks(user.id),
          api.listEmployees(user.id),
        ]);
        if (cancelled) return;
        setTasks(taskList);
        setEmployees(employeeList);
        // ตั้งค่าเริ่มต้นของ dropdown เป็นพนักงานคนแรก (ถ้ายังไม่เคยเลือก)
        setAssignedTo((prev) => prev || String(employeeList[0]?.id ?? ''));
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'โหลดข้อมูลไม่สำเร็จ');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [user.id, reloadKey]);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setCreateError('');
    try {
      const created = await api.createTask(user.id, {
        title,
        assignedTo: Number(assignedTo),
      });
      // เติมงานใหม่ที่ API ตอบกลับไว้บนสุดของรายการ จึงเห็นทันที
      setTasks((prev) => [created, ...prev]);
      setTitle('');
    } catch (err) {
      setCreateError(err.message || 'สร้างงานไม่สำเร็จ');
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className="container">
      <Header title="หน้า Admin" />
      <Notice />

      <section className="card">
        <h2>สร้างงานใหม่</h2>
        <form onSubmit={handleCreate} className="row">
          <div className="field grow">
            <label htmlFor="task-title">ชื่องาน</label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น เขียนเอกสารสรุปประชุม"
              disabled={creating}
            />
          </div>

          <div className="field">
            <label htmlFor="task-assignee">ผู้รับผิดชอบ</label>
            <select
              id="task-assignee"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              disabled={creating || employees.length === 0}
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.displayName}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="btn"
            disabled={creating || loading || employees.length === 0}
          >
            {creating ? 'กำลังสร้าง...' : 'สร้างงาน'}
          </button>
        </form>
        {createError && (
          <p className="error" role="alert">
            {createError}
          </p>
        )}
      </section>

      <section className="card">
        <h2>งานทั้งหมด ({tasks.length})</h2>

        {loading && <p className="muted">กำลังโหลดรายการงาน...</p>}

        {loadError && (
          <div role="alert">
            <p className="error">{loadError}</p>
            <button type="button" className="btn btn-secondary" onClick={retry}>
              ลองใหม่
            </button>
          </div>
        )}

        {!loading && !loadError && tasks.length === 0 && (
          <p className="muted">ยังไม่มีงาน</p>
        )}

        {!loading && !loadError && tasks.length > 0 && (
          <table className="table">
            <thead>
              <tr>
                <th>ชื่องาน</th>
                <th>ผู้รับผิดชอบ</th>
                <th>สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id}>
                  <td>{task.title}</td>
                  <td>{task.assignedToName}</td>
                  <td>
                    <span className={task.status === STATUS.DONE ? 'badge badge-done' : 'badge'}>
                      {task.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
