// Quản lý bộ đếm giờ làm việc bền vững qua localStorage & CustomEvent (đồng bộ giữa Task Detail và Topbar)

export interface ActiveWorklogTimer {
  taskId: string;
  taskCode: string;
  taskTitle: string;
  startedAt: number; // Unix timestamp (ms)
}

const STORAGE_KEY = "lineflow_active_timer_v1";
const TIMER_EVENT = "lineflow-timer-change";

// Đọc bộ đếm giờ đang chạy từ localStorage (an toàn cho SSR)
export function getActiveTimer(): ActiveWorklogTimer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveWorklogTimer>;
    if (
      typeof parsed.taskId === "string" &&
      typeof parsed.startedAt === "number" &&
      Number.isFinite(parsed.startedAt)
    ) {
      return {
        taskId: parsed.taskId,
        taskCode: typeof parsed.taskCode === "string" ? parsed.taskCode : "",
        taskTitle: typeof parsed.taskTitle === "string" ? parsed.taskTitle : "",
        startedAt: parsed.startedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

// Bắt đầu bộ đếm giờ cho 1 công việc và phát sự kiện đồng bộ toàn giao diện
export function startActiveTimer(timer: ActiveWorklogTimer): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
    window.dispatchEvent(new CustomEvent(TIMER_EVENT, { detail: timer }));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

// Dừng & xóa bộ đếm giờ đang chạy
export function clearActiveTimer(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(TIMER_EVENT, { detail: null }));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

// Đăng ký lắng nghe thay đổi bộ đếm giờ (cả cùng tab lẫn khác tab)
export function subscribeActiveTimer(
  onChange: (timer: ActiveWorklogTimer | null) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const handleCustom = (e: Event) => {
    const ce = e as CustomEvent<ActiveWorklogTimer | null>;
    onChange(ce.detail ?? null);
  };
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      onChange(getActiveTimer());
    }
  };

  window.addEventListener(TIMER_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(TIMER_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

// Định dạng số giây sang chuỗi HH:MM:SS
export function formatTimerSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}
