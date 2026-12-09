import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { ROLE, homePathFor } from './constants.js';
import RequireRole from './components/RequireRole.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import EmployeePage from './pages/EmployeePage.jsx';

// "/" และ URL ที่ไม่รู้จัก: ถ้า login แล้วไปหน้าของ role ตัวเอง ไม่งั้นไปหน้า login
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/admin"
        element={
          <RequireRole role={ROLE.ADMIN}>
            <AdminPage />
          </RequireRole>
        }
      />
      <Route
        path="/employee"
        element={
          <RequireRole role={ROLE.EMPLOYEE}>
            <EmployeePage />
          </RequireRole>
        }
      />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
