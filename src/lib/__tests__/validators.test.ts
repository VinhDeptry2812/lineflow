import { describe, expect, it } from "vitest";
import {
  bulkTaskActionSchema,
  createCommentSchema,
  createSprintSchema,
  createTaskLinkSchema,
  createTasksPayloadSchema,
  formatZodError,
  parseTaskCodeNumber,
  reorderTasksSchema,
} from "../validators";

describe("Kiểm thử bộ Zod Validators cho API", () => {
  it("chấp nhận payload tạo 1 task đầy đủ thuộc tính Agile/Jira", () => {
    const res = createTasksPayloadSchema.safeParse({
      projectId: "proj_1",
      task: {
        title: "Xây dựng luồng thanh toán",
        type: "STORY",
        status: "TODO",
        priority: "HIGH",
        storyPoints: 5,
        labels: ["Backend", "Core"],
        subtasks: ["Thiết kế DB", "Viết API"],
      },
    });
    expect(res.success).toBe(true);
  });

  it("từ chối payload tạo task khi thiếu projectId hoặc thiếu danh sách task", () => {
    const missingProject = createTasksPayloadSchema.safeParse({
      projectId: "",
      task: { title: "Task A" },
    });
    expect(missingProject.success).toBe(false);

    const emptyItems = createTasksPayloadSchema.safeParse({
      projectId: "proj_1",
      tasks: [],
    });
    expect(emptyItems.success).toBe(false);
    if (!emptyItems.success) {
      expect(formatZodError(emptyItems.error)).toContain("ít nhất một công việc");
    }
  });

  it("từ chối storyPoints âm hoặc vượt quá 100", () => {
    const res = createTasksPayloadSchema.safeParse({
      projectId: "proj_1",
      task: { title: "Task quá lớn", storyPoints: 999 },
    });
    expect(res.success).toBe(false);
  });

  it("kiểm tra payload sắp xếp Kanban (reorderTasksSchema)", () => {
    const valid = reorderTasksSchema.safeParse({
      projectId: "proj_1",
      items: [
        { id: "t1", status: "TODO", position: 0 },
        { id: "t2", status: "IN_PROGRESS", position: 1 },
      ],
    });
    expect(valid.success).toBe(true);

    const invalid = reorderTasksSchema.safeParse({
      projectId: "proj_1",
      items: [{ id: "t1", status: "INVALID_STATUS", position: -1 }],
    });
    expect(invalid.success).toBe(false);
  });

  it("kiểm tra payload tạo Sprint mới (createSprintSchema)", () => {
    const ok = createSprintSchema.safeParse({
      projectId: "proj_1",
      name: "Sprint 3 — Tối ưu hiệu năng",
      goal: "Giảm thời gian tải trang dưới 1s",
    });
    expect(ok.success).toBe(true);

    const blankName = createSprintSchema.safeParse({
      projectId: "proj_1",
      name: "   ",
    });
    expect(blankName.success).toBe(false);
  });

  it("kiểm tra payload liên kết công việc (createTaskLinkSchema)", () => {
    const ok = createTaskLinkSchema.safeParse({
      targetTaskId: "task_2",
      type: "BLOCKS",
    });
    expect(ok.success).toBe(true);

    const badType = createTaskLinkSchema.safeParse({
      targetTaskId: "task_2",
      type: "UNKNOWN_LINK",
    });
    expect(badType.success).toBe(false);
  });

  it("kiểm tra payload bình luận (createCommentSchema)", () => {
    expect(createCommentSchema.safeParse({ content: "  @[An](u1) kiểm tra giúp nhé  " }).success).toBe(true);
    expect(createCommentSchema.safeParse({ content: "   " }).success).toBe(false);
  });
});

describe("Kiểm thử hàm parseTaskCodeNumber chống trùng mã Task", () => {
  it("trích xuất đúng số thứ tự từ mã công việc hợp lệ", () => {
    expect(parseTaskCodeNumber("LF-1")).toBe(1);
    expect(parseTaskCodeNumber("LF-42")).toBe(42);
    expect(parseTaskCodeNumber("APP-108")).toBe(108);
  });

  it("trả về 0 với mã không hợp lệ", () => {
    expect(parseTaskCodeNumber("INVALID")).toBe(0);
    expect(parseTaskCodeNumber("")).toBe(0);
  });
});

describe("Kiểm thử bulkTaskActionSchema (Seam 2)", () => {
  it("chấp nhận hành động update trạng thái/ưu tiên/sprint hợp lệ", () => {
    const res = bulkTaskActionSchema.safeParse({
      taskIds: ["task_1", "task_2"],
      action: "update",
      status: "IN_PROGRESS",
      priority: "HIGH",
      sprintId: null,
    });
    expect(res.success).toBe(true);
  });

  it("chấp nhận hành động delete hàng loạt hợp lệ", () => {
    const res = bulkTaskActionSchema.safeParse({
      taskIds: ["task_1"],
      action: "delete",
    });
    expect(res.success).toBe(true);
  });

  it("từ chối khi danh sách taskIds rỗng hoặc quá 100 mục", () => {
    expect(
      bulkTaskActionSchema.safeParse({ taskIds: [], action: "delete" }).success
    ).toBe(false);

    const tooMany = Array.from({ length: 101 }, (_, i) => `task_${i}`);
    expect(
      bulkTaskActionSchema.safeParse({ taskIds: tooMany, action: "delete" }).success
    ).toBe(false);
  });

  it("từ chối hành động update nếu không truyền bất kỳ trường cập nhật nào", () => {
    const res = bulkTaskActionSchema.safeParse({
      taskIds: ["task_1"],
      action: "update",
    });
    expect(res.success).toBe(false);
  });
});
