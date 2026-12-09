import { useCallback, useEffect, useState } from 'react';
import * as api from '../api/mockApi.js';
import { STATUS } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import Header from '../components/Header.jsx';
import Notice from '../components/Notice.jsx';

export default function EmployeePage() {
  const { user } = useAuth();

  // API ส่งมาเฉพาะงานของ employee คนนี้ หน้านี้ไม่ต้องกรองเอง
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [filter, setFilter] = useState('All');

  // งานที่กำลังเปลี่ยนสถานะอยู่ (กดซ้ำไม่ได้) และ error ของการเปลี่ยนสถานะ
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const list = await api.listTasks(user.id);
        if (!cancelled) setTasks(list);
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

  const handleDone = async (task) => {
    setUpdatingId(task.id);
    setActionError('');
    try {
      const updated = await api.updateTaskStatus(user.id, task.id, STATUS.DONE);
      // อัปเดตจากค่าที่ API ตอบกลับ จอจึงตรงกับที่บันทึกจริงเสมอ
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      // ถ้าบันทึกไม่สำเร็จ ไม่แตะรายการ: จอจะไม่โชว์ว่า Done
      setActionError(err.message || 'เปลี่ยนสถานะไม่สำเร็จ');
    } finally {
      setUpdatingId(null);
    }
  };
const visible = tasks.filter((t) => filter === 'All' || t.status === filter);
  return (
    <main className="container">
      <Header title="หน้า Employee" />
      <Notice />

      <section className="card">
        <h2>งานของฉัน ({tasks.length})</h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="All">ทั้งหมด</option>
        <option value={STATUS.TODO}>To Do</option>
        <option value={STATUS.DONE}>Done</option>
        </select>

        {actionError && (
          <p className="error" role="alert">
            {actionError}
          </p>
        )}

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
          <p className="muted">ยังไม่มีงานที่ได้รับมอบหมาย</p>
        )}

        {!loading && !loadError && tasks.length > 0 && (
          <ul className="task-list">
            {visible.map((task) => (
              <li key={task.id} className="task-item">
                <span className="task-title">{task.title}</span>
                <span className={task.status === STATUS.DONE ? 'badge badge-done' : 'badge'}>
                  {task.status}
                </span>
                {/* ปุ่มมีแค่ To Do -> Done ไม่มีปุ่มย้อนกลับ */}
                {task.status === STATUS.TODO && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleDone(task)}
                    disabled={updatingId !== null}
                  >
                    {updatingId === task.id ? 'กำลังบันทึก...' : 'เปลี่ยนเป็น Done'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
