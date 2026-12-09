import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Header({ title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    // ไปหน้า login ก่อน แล้วค่อยล้าง user กัน route guard โชว์ข้อความ "กรุณาเข้าสู่ระบบ" ตอน logout
    navigate('/login', { replace: true });
    logout();
  };

  return (
    <header className="header">
      <div>
        <h1>{title}</h1>
        <p className="muted">
          ผู้ใช้: {user.displayName} ({user.role})
        </p>
      </div>
      <button type="button" className="btn btn-secondary" onClick={handleLogout}>
        Logout
      </button>
    </header>
  );
}
