// Tính toán tải công việc & năng lực (Workload & Capacity) cho từng thành viên

import { TaskItem, WorkspaceMemberItem } from "@/types/app";
import {
  DEFAULT_PROJECT_STATUSES,
  isCompletedStatus,
  ProjectStatusConfig,
} from "@/lib/project-schema";
import { isTaskOverdue } from "@/lib/utils";

export type WorkloadScope = "active_sprint" | "all";
export type WorkloadMetric = "hours" | "points";
export type WorkloadLevel = "ok" | "near" | "overloaded";

export interface MemberWorkloadRow {
  userId: string | null;
  name: string;
  avatarUrl: string | null;
  role?: string;
  openTasks: number;
  overdueTasks: number;
  totalHours: number;
  totalPoints: number;
  utilizationPercent: number;
  level: WorkloadLevel;
}

export interface ComputeWorkloadInput {
  tasks: TaskItem[];
  members: WorkspaceMemberItem[];
  statuses?: ProjectStatusConfig[];
  scope: WorkloadScope;
  activeSprintId?: string | null;
  metric: WorkloadMetric;
  capacityHours?: number;
  capacityPoints?: number;
  unassignedLabel?: string;
  now?: Date;
}

// Tính danh sách tải công việc theo từng thành viên (loại trừ Epic và các task đã thuộc nhóm COMPLETED)
export function computeMemberWorkload({
  tasks,
  members,
  statuses = DEFAULT_PROJECT_STATUSES,
  scope,
  activeSprintId = null,
  metric,
  capacityHours = 40,
  capacityPoints = 20,
  unassignedLabel = "Unassigned",
  now = new Date(),
}: ComputeWorkloadInput): MemberWorkloadRow[] {
  const safeCapHours = Math.max(1, capacityHours);
  const safeCapPoints = Math.max(1, capacityPoints);

  const openTasks = tasks.filter((t) => {
    if (t.type === "EPIC") return false;
    if (isCompletedStatus(t.status, statuses)) return false;
    if (scope === "active_sprint" && activeSprintId) {
      return t.sprintId === activeSprintId;
    }
    return true;
  });

  function evaluateRow(
    userId: string | null,
    name: string,
    avatarUrl: string | null,
    role: string | undefined,
    userTasks: TaskItem[]
  ): MemberWorkloadRow {
    const totalHours =
      Math.round(
        userTasks.reduce((acc, t) => acc + (t.estimatedHours ?? 0), 0) * 10
      ) / 10;
    const totalPoints = userTasks.reduce(
      (acc, t) => acc + (t.storyPoints ?? 0),
      0
    );
    const overdueTasks = userTasks.filter((t) =>
      isTaskOverdue(t.dueDate, t.status, statuses, now)
    ).length;

    const rawPercent =
      metric === "hours"
        ? Math.round((totalHours / safeCapHours) * 100)
        : Math.round((totalPoints / safeCapPoints) * 100);

    let level: WorkloadLevel = "ok";
    if (rawPercent > 100) level = "overloaded";
    else if (rawPercent >= 80) level = "near";

    return {
      userId,
      name,
      avatarUrl,
      role,
      openTasks: userTasks.length,
      overdueTasks,
      totalHours,
      totalPoints,
      utilizationPercent: rawPercent,
      level,
    };
  }

  const rows: MemberWorkloadRow[] = members.map((m) =>
    evaluateRow(
      m.user.id,
      m.user.name,
      m.user.avatarUrl ?? null,
      m.role,
      openTasks.filter((t) => t.assigneeId === m.user.id)
    )
  );

  // Sắp xếp người có tải cao nhất lên trước để dễ nhận diện quá tải
  rows.sort(
    (a, b) =>
      b.utilizationPercent - a.utilizationPercent || b.openTasks - a.openTasks
  );

  const unassignedTasks = openTasks.filter((t) => !t.assigneeId);
  if (unassignedTasks.length > 0) {
    rows.push(
      evaluateRow(null, unassignedLabel, null, undefined, unassignedTasks)
    );
  }

  return rows;
}
