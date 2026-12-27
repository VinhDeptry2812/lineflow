import { describe, expect, it } from "vitest";
import { computeMemberWorkload } from "./workload";
import { TaskItem, WorkspaceMemberItem } from "@/types/app";

const MEMBERS: WorkspaceMemberItem[] = [
  {
    id: "m1",
    role: "MEMBER",
    user: { id: "u1", name: "An Nguyen", email: "an@example.com", avatarUrl: null },
  },
  {
    id: "m2",
    role: "MEMBER",
    user: { id: "u2", name: "Binh Tran", email: "binh@example.com", avatarUrl: null },
  },
];

function makeTask(overrides: Partial<TaskItem>): TaskItem {
  return {
    id: "t1",
    code: "LF-1",
    title: "Task",
    description: null,
    type: "TASK",
    status: "IN_PROGRESS",
    priority: "MEDIUM",
    storyPoints: 5,
    estimatedHours: 10,
    position: 0,
    labels: [],
    dueDate: null,
    projectId: "p1",
    sprintId: "sp1",
    epicId: null,
    assigneeId: "u1",
    assignee: MEMBERS[0].user,
    subtasks: [],
    ...overrides,
  };
}

describe("Workload & Capacity Engine", () => {
  it("tính đúng tải theo giờ, phát hiện quá tải (>100%) và loại trừ task đã COMPLETED", () => {
    const customStatuses = [
      { id: "TODO", label: "To Do", color: "amber" as const, category: "UNSTARTED" as const },
      { id: "WIP", label: "WIP", color: "indigo" as const, category: "STARTED" as const },
      { id: "SHIPPED", label: "Shipped", color: "emerald" as const, category: "COMPLETED" as const },
    ];

    const tasks: TaskItem[] = [
      makeTask({ id: "t1", assigneeId: "u1", status: "WIP", estimatedHours: 30, dueDate: "2020-01-01" }),
      makeTask({ id: "t2", assigneeId: "u1", status: "TODO", estimatedHours: 18 }),
      // Task đã ở nhóm COMPLETED (SHIPPED) không tính vào tải đang mở
      makeTask({ id: "t3", assigneeId: "u1", status: "SHIPPED", estimatedHours: 50 }),
      // Epic không tính vào tải
      makeTask({ id: "t4", assigneeId: "u2", type: "EPIC", status: "WIP", estimatedHours: 100 }),
      makeTask({ id: "t5", assigneeId: "u2", status: "WIP", estimatedHours: 34 }),
      // Task chưa gán người
      makeTask({ id: "t6", assigneeId: null, assignee: null, status: "TODO", estimatedHours: 8 }),
    ];

    const rows = computeMemberWorkload({
      tasks,
      members: MEMBERS,
      statuses: customStatuses,
      scope: "all",
      metric: "hours",
      capacityHours: 40,
      now: new Date("2026-05-01"),
    });

    const an = rows.find((r) => r.userId === "u1")!;
    const binh = rows.find((r) => r.userId === "u2")!;
    const unassigned = rows.find((r) => r.userId === null)!;

    expect(an.openTasks).toBe(2);
    expect(an.overdueTasks).toBe(1);
    expect(an.totalHours).toBe(48);
    expect(an.utilizationPercent).toBe(120);
    expect(an.level).toBe("overloaded");

    expect(binh.openTasks).toBe(1);
    expect(binh.totalHours).toBe(34);
    expect(binh.utilizationPercent).toBe(85);
    expect(binh.level).toBe("near");

    expect(unassigned.openTasks).toBe(1);
    expect(unassigned.totalHours).toBe(8);
  });

  it("lọc đúng theo phạm vi Active Sprint và tính theo Story Points", () => {
    const tasks: TaskItem[] = [
      makeTask({ id: "t1", assigneeId: "u1", sprintId: "sp1", storyPoints: 13 }),
      makeTask({ id: "t2", assigneeId: "u1", sprintId: "sp2", storyPoints: 8 }),
    ];

    const rows = computeMemberWorkload({
      tasks,
      members: MEMBERS,
      scope: "active_sprint",
      activeSprintId: "sp1",
      metric: "points",
      capacityPoints: 20,
    });

    const an = rows.find((r) => r.userId === "u1")!;
    expect(an.openTasks).toBe(1);
    expect(an.totalPoints).toBe(13);
    expect(an.utilizationPercent).toBe(65);
    expect(an.level).toBe("ok");
  });
});
