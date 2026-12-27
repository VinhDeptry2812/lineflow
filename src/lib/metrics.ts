// Tính toán các chỉ số Agile thực tế: Cycle Time, Lead Time và Sprint Burnup Chart (phát hiện Scope Creep)
import type { SprintItem, TaskItem } from "@/types/app";

export interface CycleLeadMetrics {
  completedCount: number;
  avgCycleTimeHours: number | null;
  avgLeadTimeHours: number | null;
}

// Tính Cycle Time (completedAt - startedAt) và Lead Time (completedAt - createdAt) trung bình
export function computeCycleAndLeadTime(tasks: TaskItem[]): CycleLeadMetrics {
  const doneTasks = tasks.filter((t) => t.status === "DONE" && t.type !== "EPIC");
  const cycleHours: number[] = [];
  const leadHours: number[] = [];

  for (const t of doneTasks) {
    const endRaw = t.completedAt ?? t.updatedAt;
    if (!endRaw) continue;
    const endMs = new Date(endRaw).getTime();
    if (!Number.isFinite(endMs)) continue;

    if (t.startedAt) {
      const startMs = new Date(t.startedAt).getTime();
      if (Number.isFinite(startMs) && endMs >= startMs) {
        cycleHours.push((endMs - startMs) / 3_600_000);
      }
    }

    if (t.createdAt) {
      const createdMs = new Date(t.createdAt).getTime();
      if (Number.isFinite(createdMs) && endMs >= createdMs) {
        leadHours.push((endMs - createdMs) / 3_600_000);
      }
    }
  }

  const avg = (arr: number[]) =>
    arr.length > 0
      ? Math.round((arr.reduce((sum, v) => sum + v, 0) / arr.length) * 10) / 10
      : null;

  return {
    completedCount: doneTasks.length,
    avgCycleTimeHours: avg(cycleHours),
    avgLeadTimeHours: avg(leadHours),
  };
}

// Định dạng số giờ sang chuỗi dễ đọc tiếng Việt (ví dụ: "18.5 giờ" hoặc "2.4 ngày")
export function formatDurationHours(hours: number | null): string {
  if (hours === null) return "Chưa có dữ liệu";
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days} ngày`;
}

export interface BurnupPoint {
  day: string;
  "Tổng phạm vi": number;
  "Hoàn thành": number | null;
}

// Tính dữ liệu Sprint Burnup Chart theo ngày để phát hiện Scope Creep (tăng phạm vi giữa Sprint)
export function computeSprintBurnup(
  sprint: SprintItem | undefined,
  tasks: TaskItem[],
  nowInput?: Date
): { points: BurnupPoint[]; scopeIncreased: boolean; totalScope: number } {
  if (!sprint) return { points: [], scopeIncreased: false, totalScope: 0 };

  const sprintTasks = tasks.filter((t) => t.sprintId === sprint.id && t.type !== "EPIC");
  if (sprintTasks.length === 0) {
    return { points: [], scopeIncreased: false, totalScope: 0 };
  }

  const now = nowInput ?? new Date();
  const start = sprint.startDate ? new Date(sprint.startDate) : new Date(now.getTime() - 7 * 86_400_000);
  const end = sprint.endDate ? new Date(sprint.endDate) : new Date(start.getTime() + 13 * 86_400_000);
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const totalDays = Math.max(
    1,
    Math.min(31, Math.round((endDay.getTime() - startDay.getTime()) / 86_400_000) + 1)
  );

  // Trọng số mỗi task: dùng storyPoints nếu có, mặc định 1 điểm
  const weightOf = (t: TaskItem) => (t.storyPoints && t.storyPoints > 0 ? t.storyPoints : 1);

  const points: BurnupPoint[] = [];
  let initialScope = 0;

  for (let i = 0; i < totalDays; i++) {
    const dayDate = new Date(startDay.getTime() + i * 86_400_000);
    const dayEndMs = new Date(
      dayDate.getFullYear(),
      dayDate.getMonth(),
      dayDate.getDate(),
      23,
      59,
      59,
      999
    ).getTime();

    const isFuture = dayDate.getTime() > todayEnd.getTime();
    let scopeAtDay = 0;
    let completedAtDay = 0;

    for (const t of sprintTasks) {
      const w = weightOf(t);
      const createdMs = t.createdAt ? new Date(t.createdAt).getTime() : startDay.getTime();
      if (createdMs <= dayEndMs || i === totalDays - 1) {
        scopeAtDay += w;
      }

      if (!isFuture && t.status === "DONE") {
        const doneMs = new Date(t.completedAt ?? t.updatedAt ?? dayEndMs).getTime();
        if (doneMs <= dayEndMs) {
          completedAtDay += w;
        }
      }
    }

    if (i === 0) initialScope = scopeAtDay;
    const label = `${dayDate.getDate()}/${dayDate.getMonth() + 1}`;
    points.push({
      day: label,
      "Tổng phạm vi": scopeAtDay,
      "Hoàn thành": isFuture ? null : completedAtDay,
    });
  }

  const finalScope = points[points.length - 1]?.["Tổng phạm vi"] ?? 0;
  return {
    points,
    scopeIncreased: finalScope > initialScope,
    totalScope: finalScope,
  };
}
