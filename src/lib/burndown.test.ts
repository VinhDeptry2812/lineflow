import { describe, expect, it } from "vitest";
import { computeSprintBurndown } from "./burndown";
import type { SprintItem, TaskItem } from "@/types/app";

function makeSprint(overrides: Partial<SprintItem> = {}): SprintItem {
  return {
    id: "sp-1",
    name: "Sprint 1",
    goal: "Hoàn thiện tính năng",
    status: "ACTIVE",
    startDate: "2026-12-20T00:00:00.000Z",
    endDate: "2026-12-24T00:00:00.000Z",
    projectId: "proj-1",
    createdAt: "2026-12-20T00:00:00.000Z",
    ...overrides,
  };
}

function makeTask(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: "t-1",
    code: "LF-1",
    title: "Task mẫu",
    description: null,
    type: "TASK",
    status: "TODO",
    priority: "MEDIUM",
    storyPoints: 5,
    position: 0,
    labels: [],
    dueDate: null,
    projectId: "proj-1",
    sprintId: "sp-1",
    epicId: null,
    assigneeId: null,
    createdAt: "2026-12-20T08:00:00.000Z",
    updatedAt: "2026-12-20T08:00:00.000Z",
    assignee: null,
    subtasks: [],
    ...overrides,
  };
}

describe("computeSprintBurndown", () => {
  it("tính đúng điểm lý tưởng, điểm thực tế theo ngày hoàn thành và ẩn ngày tương lai", () => {
    const sprint = makeSprint();
    const tasks: TaskItem[] = [
      makeTask({
        id: "t-1",
        storyPoints: 5,
        status: "DONE",
        updatedAt: "2026-12-21T10:00:00.000Z",
      }),
      makeTask({
        id: "t-2",
        storyPoints: 5,
        status: "IN_PROGRESS",
        updatedAt: "2026-12-22T10:00:00.000Z",
      }),
      // Epic không được cộng vào điểm Sprint
      makeTask({
        id: "t-epic",
        type: "EPIC",
        storyPoints: 13,
        status: "TODO",
      }),
    ];

    const today = new Date("2026-12-22T15:00:00.000Z");
    const result = computeSprintBurndown(sprint, tasks, today);

    expect(result.totalPoints).toBe(10);
    expect(result.completedPoints).toBe(5);
    expect(result.remainingPoints).toBe(5);
    expect(result.points.length).toBe(5);

    // Ngày 20/12: chưa hoàn thành -> còn 10 điểm
    expect(result.points[0]["Thực tế"]).toBe(10);
    // Ngày 21/12: hoàn thành 5 điểm -> còn 5 điểm
    expect(result.points[1]["Thực tế"]).toBe(5);
    // Ngày 22/12 (hôm nay): vẫn còn 5 điểm
    expect(result.points[2]["Thực tế"]).toBe(5);
    // Ngày 23/12 & 24/12 (tương lai): đường thực tế phải là null
    expect(result.points[3]["Thực tế"]).toBeNull();
    expect(result.points[4]["Thực tế"]).toBeNull();
    // Đường lý tưởng giảm đều về 0
    expect(result.points[0]["Lý tưởng"]).toBe(10);
    expect(result.points[4]["Lý tưởng"]).toBe(0);
  });

  it("trả về mảng rỗng khi không có Sprint hoặc Sprint không có task", () => {
    expect(computeSprintBurndown(null, []).points).toEqual([]);
    expect(computeSprintBurndown(makeSprint(), []).points).toEqual([]);
  });
});
