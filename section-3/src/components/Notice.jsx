import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// แสดงข้อความที่ route guard ส่งมากับการ redirect (location.state.message)
// อ่านเก็บไว้ครั้งเดียว แล้วล้างออกจาก history เพื่อไม่ให้ข้อความโผล่ซ้ำเมื่อ refresh
export default function Notice() {
  const location = useLocation();
  const navigate = useNavigate();
  const [message] = useState(() => location.state?.message ?? '');

  useEffect(() => {
    if (location.state?.message) {
      navigate(location.pathname, { replace: true, state: null });
    }
    // ทำครั้งเดียวตอนหน้าเปิด
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!message) return null;
  return (
    <p className="notice" role="status">
      {message}
    </p>
  );
}
