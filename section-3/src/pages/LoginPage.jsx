import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homePathFor } from '../constants.js';
import Notice from '../components/Notice.jsx';

export default function LoginPage() {
  const { user, login } = useAuth();
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // login แล้วเข้า /login อีก (หรือเพิ่ง login สำเร็จ) -> ไปหน้าของ role ตัวเอง
  if (user) {
    return <Navigate to={homePathFor(user.role)} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(username);
    } catch (err) {
      setError(err.message || 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container narrow">
      <Notice />
      <h1>เข้าสู่ระบบ</h1>

      <form onSubmit={handleSubmit} className="card">
        <label htmlFor="username">Username</label>
        <input
          id="username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="เช่น admin"
          autoComplete="username"
          disabled={loading}
          autoFocus
        />

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn" disabled={loading}>
          {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
        </button>
      </form>

      <p className="muted">
        บัญชีทดสอบ: <code>admin</code> (Admin), <code>somchai</code> และ <code>malee</code> (Employee)
      </p>
    </main>
  );
}
