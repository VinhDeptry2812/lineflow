import { SprintItem, TaskItem } from "@/types/app";

export interface BurndownPoint {
  day: string;
  dateKey: string;
  "Lý tưởng": number;
  "Thực tế": number | null;
}

// Chuyển đối tượng Date về chuỗi YYYY-MM-DD theo giờ địa phương để so sánh theo ngày
function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Tính dữ liệu biểu đồ Burndown thực tế cho Active Sprint dựa trên ngày hoàn thành thực của từng task
export function computeSprintBurndown(
  sprint: SprintItem | null | undefined,
  tasks: TaskItem[],
  today: Date = new Date()
): {
  points: BurndownPoint[];
  totalPoints: number;
  completedPoints: number;
  remainingPoints: number;
} {
  if (!sprint) {
    return {
      points: [],
      totalPoints: 0,
      completedPoints: 0,
      remainingPoints: 0,
    };
  }

  const sprintTasks = tasks.filter(
    (t) => t.sprintId === sprint.id && t.type !== "EPIC"
  );
  const totalPoints = sprintTasks.reduce(
    (acc, t) => acc + (t.storyPoints ?? 1),
    0
  );
  const completedPoints = sprintTasks
    .filter((t) => t.status === "DONE")
    .reduce((acc, t) => acc + (t.storyPoints ?? 1), 0);
  const remainingPoints = Math.max(0, totalPoints - completedPoints);

  if (totalPoints === 0) {
    return {
      points: [],
      totalPoints: 0,
      completedPoints: 0,
      remainingPoints: 0,
    };
  }

  // Xác định khung ngày bắt đầu và kết thúc Sprint (mặc định 14 ngày nếu chưa đặt)
  const start = sprint.startDate
    ? new Date(sprint.startDate)
    : sprint.createdAt
      ? new Date(sprint.createdAt)
      : new Date(today);
  start.setHours(0, 0, 0, 0);

  const end = sprint.endDate
    ? new Date(sprint.endDate)
    : new Date(start.getTime() + 13 * 24 * 60 * 60 * 1000);
  end.setHours(0, 0, 0, 0);

  const totalDays = Math.max(
    1,
    Math.min(
      31,
      Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
    )
  );

  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);
  const todayKey = toDateKey(todayEnd);

  // Gom nhóm số điểm đã hoàn thành theo ngày (dùng updatedAt của task có status === DONE)
  const donePointsByDate = new Map<string, number>();
  for (const task of sprintTasks) {
    if (task.status !== "DONE") continue;
    const pts = task.storyPoints ?? 1;
    const doneDate = new Date(task.updatedAt ?? task.createdAt ?? today);
    const doneKey = toDateKey(doneDate);
    donePointsByDate.set(doneKey, (donePointsByDate.get(doneKey) ?? 0) + pts);
  }

  const points: BurndownPoint[] = [];
  let cumulativeDone = 0;

  // Cộng trước các task hoàn thành trước ngày bắt đầu Sprint (nếu có)
  const startKey = toDateKey(start);
  for (const [dateKey, pts] of donePointsByDate.entries()) {
    if (dateKey < startKey) {
      cumulativeDone += pts;
    }
  }

  for (let i = 0; i <= totalDays; i++) {
    const current = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const dateKey = toDateKey(current);
    const ideal = Math.max(
      0,
      Math.round((totalPoints * (totalDays - i)) / totalDays)
    );

    if (donePointsByDate.has(dateKey)) {
      cumulativeDone += donePointsByDate.get(dateKey) ?? 0;
    }

    // Chỉ vẽ đường Thực tế đến ngày hôm nay (không bịa số liệu cho ngày tương lai)
    const isFuture = dateKey > todayKey && sprint.status !== "COMPLETED";
    const actual = isFuture
      ? null
      : Math.max(0, totalPoints - cumulativeDone);

    const dd = String(current.getDate()).padStart(2, "0");
    const mm = String(current.getMonth() + 1).padStart(2, "0");

    points.push({
      day: `${dd}/${mm}`,
      dateKey,
      "Lý tưởng": ideal,
      "Thực tế": actual,
    });
  }

  return {
    points,
    totalPoints,
    completedPoints,
    remainingPoints,
  };
}
