import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const POLL_INTERVAL_MS = 10000;

export default function EmployeeTasks() {
  const { user, token } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [savingIds, setSavingIds] = useState([]); // งานที่กำลังบันทึก (ปุ่มกดซ้ำไม่ได้)

  const savingCount = useRef(0); // จำนวนคำขอบันทึกที่ยังค้างอยู่ ใช้กัน poll เอาข้อมูลเก่ามาทับ
  const savingSet = useRef(new Set()); // กันกดซ้ำแบบทันที (state อัปเดตไม่ทัน ถ้ากดสองครั้งติดกัน)
  const fetchSeq = useRef(0); // ลำดับคำขอดึงข้อมูล ใช้ทิ้งผลของคำขอเก่าที่ตอบกลับมาช้ากว่า

  // โหลดครั้งแรก + ดึงใหม่ทุก 10 วินาที และหยุดเมื่อออกจากหน้า (cleanup)
  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      const seq = ++fetchSeq.current;
      try {
        const data = await api.getTasks(token);
        // ทิ้งผลถ้า: ออกจากหน้าแล้ว / มีคำขอใหม่กว่า / กำลังบันทึกอยู่ (กันทับค่าที่ผู้ใช้เพิ่งกด)
        if (cancelled || seq !== fetchSeq.current || savingCount.current > 0) return;
        setTasks(data.tasks);
        setLoadError('');
      } catch (e) {
        if (!cancelled) setLoadError(e?.message || 'โหลดข้อมูลไม่สำเร็จ');
      }
    }

    setLoading(true);
    refresh().finally(() => {
      if (!cancelled) setLoading(false);
    });

    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token]);

  const visible = tasks.filter(
    (t) =>
      Number(t.assigned_to) === Number(user.id) &&
      (filter === 'All' || t.status === filter)
  );

  const markDone = async (task) => {
    if (savingSet.current.has(task.id)) return; // กันกดซ้ำระหว่างรอ server
    savingSet.current.add(task.id);

    const previousStatus = task.status;
    setActionError('');
    savingCount.current += 1;
    setSavingIds((ids) => [...ids, task.id]);

    // แสดง Done ทันที โดยสร้าง object/array ใหม่ (ไม่แก้ state เดิม)
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: 'Done' } : t)));

    try {
      const saved = await api.updateStatus(token, task.id, 'Done');
      // ใช้ค่าที่ server บันทึกจริงเป็นหลัก
      setTasks((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
    } catch (e) {
      // บันทึกไม่สำเร็จ: คืนสถานะเดิม จอจะไม่โชว์ว่า Done
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: previousStatus } : t))
      );
      setActionError(e?.message || 'อัปเดตไม่สำเร็จ');
    } finally {
      savingCount.current -= 1;
      savingSet.current.delete(task.id);
      setSavingIds((ids) => ids.filter((id) => id !== task.id));
    }
  };

  return (
    <div className="page">
      <select value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option>All</option>
        <option>To Do</option>
        <option>Done</option>
      </select>

      {loading && <p>กำลังโหลด...</p>}
      {loadError && <p className="error">{loadError}</p>}
      {actionError && <p className="error">{actionError}</p>}

      <ul>
        {visible.map((t) => (
          <li key={t.id}>
            {t.title} — {t.status}
            {t.status !== 'Done' && (
              <button onClick={() => markDone(t)} disabled={savingIds.includes(t.id)}>
                {savingIds.includes(t.id) ? 'กำลังบันทึก...' : 'เปลี่ยนเป็น Done'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
