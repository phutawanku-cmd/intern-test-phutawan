import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as api from '../api/mockApi.js';

// เก็บ user ที่ login ไว้ที่เดียวสำหรับทั้งแอป
// สำเนาใน sessionStorage ทำให้กด refresh แล้วไม่หลุด login (ปิดแท็บแล้วหายเอง)
const STORAGE_KEY = 'task-manager-mock:user';

function readStoredUser() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  // ตรวจสอบผ่าน mock API (มี delay) ถ้าไม่ผ่านจะ throw ApiError ให้หน้า Login แสดงข้อความ
  const login = useCallback(async (username) => {
    const loggedIn = await api.login(username);
    setUser(loggedIn);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(loggedIn));
    } catch {
      // storage ใช้ไม่ได้ (เช่น private mode) ก็ยัง login ได้ แค่ refresh แล้วหลุด
    }
    return loggedIn;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ไม่ต้องทำอะไร
    }
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth ต้องใช้ภายใน <AuthProvider>');
  }
  return ctx;
}
