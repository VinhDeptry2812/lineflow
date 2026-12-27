import { describe, expect, it } from "vitest";
import {
  DEFAULT_WORKFLOW_CONFIG,
  evaluateDoneTransitionGuards,
  parseWorkflowConfig,
} from "./workflow";
import { ISSUE_TEMPLATES, isDefaultTemplateOrEmpty } from "./issue-templates";
import {
  computeCycleAndLeadTime,
  computeSprintBurnup,
  formatDurationHours,
} from "./metrics";
import type { SprintItem, TaskItem } from "@/types/app";

function makeTask(partial: Partial<TaskItem>): TaskItem {
  return {
    id: partial.id ?? "t1",
    code: partial.code ?? "LF-1",
    title: partial.title ?? "Công việc mẫu",
    description: null,
    type: partial.type ?? "TASK",
    status: partial.status ?? "TODO",
    priority: partial.priority ?? "MEDIUM",
    storyPoints: partial.storyPoints ?? 3,
    position: 0,
    labels: [],
    dueDate: null,
    projectId: "p1",
    sprintId: partial.sprintId ?? "s1",
    epicId: null,
    assigneeId: null,
    assignee: null,
    subtasks: [],
    createdAt: partial.createdAt,
    updatedAt: partial.updatedAt,
    startedAt: partial.startedAt,
    completedAt: partial.completedAt,
  };
}

describe("Workflow Guards & Config", () => {
  it("parse cấu hình mặc định và giá trị tùy chỉnh an toàn", () => {
    expect(parseWorkflowConfig(null)).toEqual(DEFAULT_WORKFLOW_CONFIG);
    const custom = parseWorkflowConfig({
      wipLimitInProgress: 3,
      blockDoneIfOpenSubtasks: true,
      autoInProgressOnAssign: true,
    });
    expect(custom.wipLimitInProgress).toBe(3);
    expect(custom.blockDoneIfOpenSubtasks).toBe(true);
    expect(custom.autoInProgressOnAssign).toBe(true);
  });

  it("chặn chuyển sang DONE khi bị Blocker hoặc còn Subtask mở theo cấu hình", () => {
    const blocked = evaluateDoneTransitionGuards({
      config: { ...DEFAULT_WORKFLOW_CONFIG, blockDoneIfBlocked: true, blockDoneIfOpenSubtasks: true },
      openBlockerCodes: ["LF-10"],
      openSubtasksCount: 2,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reasons.length).toBe(2);

    const allowed = evaluateDoneTransitionGuards({
      config: { ...DEFAULT_WORKFLOW_CONFIG, blockDoneIfBlocked: true, blockDoneIfOpenSubtasks: false },
      openBlockerCodes: [],
      openSubtasksCount: 3,
    });
    expect(allowed.allowed).toBe(true);
  });
});

describe("Issue Templates", () => {
  it("nhận diện nội dung rỗng hoặc mẫu mặc định để không ghi đè dữ liệu người dùng", () => {
    expect(isDefaultTemplateOrEmpty("")).toBe(true);
    expect(isDefaultTemplateOrEmpty(ISSUE_TEMPLATES.BUG)).toBe(true);
    expect(isDefaultTemplateOrEmpty("Mô tả riêng của người dùng")).toBe(false);
  });
});

describe("Agile Metrics: Cycle Time, Lead Time & Burnup", () => {
  it("tính đúng Cycle Time và Lead Time trung bình", () => {
    const tasks = [
      makeTask({
        id: "1",
        status: "DONE",
        createdAt: "2026-12-01T00:00:00Z",
        startedAt: "2026-12-02T00:00:00Z",
        completedAt: "2026-12-03T00:00:00Z", // Cycle 24h, Lead 48h
      }),
      makeTask({
        id: "2",
        status: "DONE",
        createdAt: "2026-12-01T00:00:00Z",
        startedAt: "2026-12-01T12:00:00Z",
        completedAt: "2026-12-02T00:00:00Z", // Cycle 12h, Lead 24h
      }),
    ];
    const m = computeCycleAndLeadTime(tasks);
    expect(m.completedCount).toBe(2);
    expect(m.avgCycleTimeHours).toBe(18);
    expect(m.avgLeadTimeHours).toBe(36);
    expect(formatDurationHours(m.avgCycleTimeHours)).toBe("18 giờ");
    expect(formatDurationHours(m.avgLeadTimeHours)).toBe("1.5 ngày");
  });

  it("phát hiện Scope Creep trên Sprint Burnup Chart", () => {
    const sprint: SprintItem = {
      id: "s1",
      name: "Sprint 1",
      goal: null,
      status: "ACTIVE",
      startDate: "2026-12-01T00:00:00Z",
      endDate: "2026-12-05T00:00:00Z",
      projectId: "p1",
    };
    const tasks = [
      makeTask({
        id: "1",
        status: "DONE",
        storyPoints: 5,
        createdAt: "2026-11-30T00:00:00Z",
        completedAt: "2026-12-02T12:00:00Z",
      }),
      makeTask({
        id: "2",
        status: "TODO",
        storyPoints: 3,
        createdAt: "2026-12-03T10:00:00Z", // Thêm giữa Sprint -> Scope Creep
      }),
    ];
    const res = computeSprintBurnup(sprint, tasks, new Date("2026-12-04T12:00:00Z"));
    expect(res.points.length).toBe(5);
    expect(res.scopeIncreased).toBe(true);
    expect(res.totalScope).toBe(8);
    expect(res.points[4]["Hoàn thành"]).toBeNull(); // Ngày tương lai
  });
});
