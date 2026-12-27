// Khóa lưu trạng thái giao diện Sáng / Tối trong localStorage dùng chung toàn ứng dụng
export const THEME_STORAGE_KEY = "lineflow-theme";

export type AppTheme = "light" | "dark";

// Đọc giao diện hiện tại từ DOM (mặc định là Light Mode)
export function getCurrentTheme(): AppTheme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

// Đồng bộ giao diện đã lưu từ localStorage khi trang được mở ở phía trình duyệt (mặc định Light Mode)
export function syncThemeFromStorage(): AppTheme {
  if (typeof window === "undefined") return "light";
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === "dark") {
    document.documentElement.classList.add("dark");
    return "dark";
  }
  document.documentElement.classList.remove("dark");
  return "light";
}

// Chuyển đổi qua lại giữa Light Mode và Dark Mode và lưu vào localStorage
export function toggleAppTheme(): AppTheme {
  const isDark = document.documentElement.classList.toggle("dark");
  const next: AppTheme = isDark ? "dark" : "light";
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage ở chế độ ẩn danh nghiêm ngặt
  }
  return next;
}
