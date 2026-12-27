import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Hàm gộp class Tailwind an toàn, tránh xung đột class
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Hàm định dạng ngày tháng ngắn gọn theo ngôn ngữ (mặc định hỗ trợ cả EN và VI)
export function formatDateShort(
  date: Date | string | null | undefined,
  locale: "en" | "vi" = "vi"
): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    day: "2-digit",
    month: locale === "en" ? "short" : "2-digit",
  }).format(d);
}

// Chuyển đổi ngày sang chuỗi YYYY-MM-DD cho thẻ <input type="date">
export function toDateInputValue(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

// Kiểm tra công việc có bị quá hạn hay chưa (chỉ tính khi chưa DONE)
export function isTaskOverdue(
  dueDate: Date | string | null | undefined,
  status: string,
  now: Date = new Date()
): boolean {
  if (!dueDate || status === "DONE") return false;
  const due = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  if (Number.isNaN(due.getTime())) return false;
  // So sánh theo cuối ngày hạn chót (UTC) hoặc theo mốc ngày hiện tại
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  return dueDay.getTime() < todayStart.getTime();
}

// Escape một ô dữ liệu CSV theo chuẩn RFC 4180
function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\r\n]/.test(safe) ? `"${safe}"` : safe;
}

// Tạo nội dung chuỗi CSV (có UTF-8 BOM) từ danh sách công việc
export function buildTasksCsv(
  tasks: Array<{
    code: string;
    title: string;
    status: string;
    priority: string;
    labels: string[];
    dueDate: string | null;
    assignee: { name: string } | null;
  }>
): string {
  const headers = [
    "Mã",
    "Tiêu đề",
    "Trạng thái",
    "Độ ưu tiên",
    "Người phụ trách",
    "Hạn chót",
    "Nhãn",
  ];
  const rows = tasks.map((t) => [
    escapeCsvCell(t.code),
    escapeCsvCell(t.title),
    escapeCsvCell(t.status),
    escapeCsvCell(t.priority),
    escapeCsvCell(t.assignee?.name ?? "Chưa giao"),
    escapeCsvCell(t.dueDate ? toDateInputValue(t.dueDate) : ""),
    escapeCsvCell(t.labels.join(", ")),
  ]);
  return "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
}

// Tải xuống file CSV danh sách công việc trên trình duyệt
export function exportTasksToCsv(
  tasks: Parameters<typeof buildTasksCsv>[0],
  projectKey: string
) {
  const csv = buildTasksCsv(tasks);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${projectKey.toLowerCase()}-tasks.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
