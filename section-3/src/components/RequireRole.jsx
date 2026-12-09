import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE, homePathFor } from '../constants.js';

// Route guard: ครอบหน้าที่จำกัดสิทธิ์ไว้ที่เดียว
// 1) ยังไม่ login      -> /login
// 2) login แต่ role ไม่ตรง -> หน้าของ role ตัวเอง พร้อมข้อความแจ้ง
// 3) ผ่าน              -> แสดงหน้านั้น
export default function RequireRole({ role, children }) {
  const { user } = useAuth();

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }}
      />
    );
  }

  if (user.role !== role) {
    const pageName = role === ROLE.ADMIN ? 'Admin' : 'Employee';
    return (
      <Navigate
        to={homePathFor(user.role)}
        replace
        state={{ message: `คุณไม่มีสิทธิ์เข้าหน้า ${pageName} ระบบพากลับมาหน้าของคุณแล้ว` }}
      />
    );
  }

  return children;
}
