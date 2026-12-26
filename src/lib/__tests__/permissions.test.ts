import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { canEditTasks, isWorkspaceAdmin } from "@/lib/permissions";
import { buildTasksCsv, formatDateShort, isTaskOverdue, toDateInputValue } from "@/lib/utils";
import { extractMentionedUserIds, formatMentionText } from "@/lib/mentions";

describe("Phân quyền RBAC (permissions.ts)", () => {
  it("ADMIN và MEMBER được phép chỉnh sửa công việc, VIEWER thì không", () => {
    expect(canEditTasks(Role.ADMIN)).toBe(true);
    expect(canEditTasks(Role.MEMBER)).toBe(true);
    expect(canEditTasks(Role.VIEWER)).toBe(false);
    expect(canEditTasks(null)).toBe(false);
  });

  it("Chỉ ADMIN mới có quyền quản trị Workspace", () => {
    expect(isWorkspaceAdmin(Role.ADMIN)).toBe(true);
    expect(isWorkspaceAdmin(Role.MEMBER)).toBe(false);
    expect(isWorkspaceAdmin(Role.VIEWER)).toBe(false);
    expect(isWorkspaceAdmin(null)).toBe(false);
  });
});

describe("Tiện ích ngày tháng & hạn chót (utils.ts)", () => {
  it("formatDateShort định dạng đúng ngày hợp lệ và trả về chuỗi rỗng khi null", () => {
    expect(formatDateShort(null)).toBe("");
    expect(formatDateShort("invalid-date")).toBe("");
    expect(formatDateShort("2026-12-26T00:00:00.000Z")).toMatch(/26[\/-]12/);
  });

  it("toDateInputValue chuyển sang YYYY-MM-DD chuẩn cho input date", () => {
    expect(toDateInputValue("2026-12-26T10:30:00.000Z")).toBe("2026-12-26");
    expect(toDateInputValue(null)).toBe("");
  });

  it("isTaskOverdue phát hiện đúng task quá hạn và bỏ qua task đã DONE", () => {
    const now = new Date(2026, 11, 26); // 26/12/2026
    expect(isTaskOverdue(new Date(2026, 11, 25), "TODO", now)).toBe(true);
    expect(isTaskOverdue(new Date(2026, 11, 25), "DONE", now)).toBe(false);
    expect(isTaskOverdue(new Date(2026, 11, 26), "IN_PROGRESS", now)).toBe(false);
    expect(isTaskOverdue(new Date(2026, 11, 28), "TODO", now)).toBe(false);
    expect(isTaskOverdue(null, "TODO", now)).toBe(false);
  });

  it("buildTasksCsv tạo chuỗi CSV có UTF-8 BOM và escape đúng dấu phẩy, ngoặc kép", () => {
    const csv = buildTasksCsv([
      {
        code: "LF-1",
        title: 'Sửa "UI", thêm lọc',
        status: "TODO",
        priority: "HIGH",
        labels: ["Frontend", "UI"],
        dueDate: "2026-12-26T00:00:00.000Z",
        assignee: { name: "Minh Quân" },
      },
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Sửa ""UI"", thêm lọc"');
    expect(csv).toContain("2026-12-26");
  });
});

describe("Tiện ích @mention (mentions.ts)", () => {
  it("extractMentionedUserIds trích xuất đúng danh sách userId duy nhất", () => {
    const content = "Nhờ @[Thu Hà](user_2) và @[Minh Quân](user_1) xem giúp @[Thu Hà](user_2)!";
    expect(extractMentionedUserIds(content)).toEqual(["user_2", "user_1"]);
    expect(extractMentionedUserIds("Bình luận bình thường không có tag")).toEqual([]);
  });

  it("formatMentionText chuyển đổi token mention sang định dạng Markdown dễ đọc", () => {
    const content = "Chào @[Thu Hà](user_2), kiểm tra giúp nhé.";
    expect(formatMentionText(content)).toBe("Chào **@Thu Hà**, kiểm tra giúp nhé.");
  });
});
