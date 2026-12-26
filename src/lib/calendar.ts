export interface CalendarTaskLike {
  dueDate?: string | null;
}

export interface CalendarDayCell<T extends CalendarTaskLike> {
  date: Date;
  dateKey: string; // Định dạng YYYY-MM-DD
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  tasks: T[];
}

// Chuyển ngày (year, monthIndex 0-11, day) sang chuỗi YYYY-MM-DD chuẩn
export function formatDateKey(year: number, monthIndex: number, day: number): string {
  const yyyy = String(year).padStart(4, "0");
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Trích xuất YYYY-MM-DD từ chuỗi ISO hoặc chuỗi YYYY-MM-DD
export function extractDateKey(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(dateStr.trim());
  if (match) return match[1];
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatDateKey(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

// Xây dựng lưới các ngày trong tháng theo chuẩn Thứ 2 -> Chủ nhật và gom Task theo dueDate
export function buildCalendarMonthDays<T extends CalendarTaskLike>(
  year: number,
  monthIndex: number,
  tasks: T[],
  todayRef: Date = new Date()
): CalendarDayCell<T>[] {
  const todayKey = formatDateKey(
    todayRef.getFullYear(),
    todayRef.getMonth(),
    todayRef.getDate()
  );

  // Gom nhóm task theo dateKey (O(n))
  const taskMap = new Map<string, T[]>();
  for (const task of tasks) {
    const key = extractDateKey(task.dueDate);
    if (!key) continue;
    const bucket = taskMap.get(key);
    if (bucket) {
      bucket.push(task);
    } else {
      taskMap.set(key, [task]);
    }
  }

  const firstOfMonth = new Date(year, monthIndex, 1);
  // getDay(): 0 = CN, 1 = T2 ... 6 = T7 -> đổi sang 0 = T2 ... 6 = CN
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalUsed = startOffset + daysInMonth;
  const totalCells = Math.ceil(totalUsed / 7) * 7;

  const cells: CalendarDayCell<T>[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
    const cellYear = cellDate.getFullYear();
    const cellMonth = cellDate.getMonth();
    const cellDay = cellDate.getDate();
    const dateKey = formatDateKey(cellYear, cellMonth, cellDay);

    cells.push({
      date: cellDate,
      dateKey,
      dayNumber: cellDay,
      isCurrentMonth: cellYear === year && cellMonth === monthIndex,
      isToday: dateKey === todayKey,
      tasks: taskMap.get(dateKey) ?? [],
    });
  }

  return cells;
}
