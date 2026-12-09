// ค่าคงที่ที่ใช้ร่วมกันทั้ง mock API และหน้าเว็บ
// รวมไว้ที่เดียวเพื่อไม่ให้พิมพ์ข้อความสถานะ/role ผิดกันคนละที่

export const ROLE = {
  ADMIN: 'admin',
  EMPLOYEE: 'employee',
};

export const STATUS = {
  TODO: 'To Do',
  DONE: 'Done',
};

const HOME_PATH = {
  [ROLE.ADMIN]: '/admin',
  [ROLE.EMPLOYEE]: '/employee',
};

// หน้าแรกของแต่ละ role (ใช้ตอน login สำเร็จ และตอน redirect จาก route guard)
export function homePathFor(role) {
  return HOME_PATH[role] ?? '/login';
}
