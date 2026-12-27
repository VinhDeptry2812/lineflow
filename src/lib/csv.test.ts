import { describe, expect, it } from "vitest";
import {
  buildSampleImportCsv,
  escapeCsvCell,
  exportTasksToCsv,
  parseTasksCsv,
  UTF8_BOM,
} from "./csv";
import type { TaskItem } from "@/types/app";

describe("CSV export & import utilities", () => {
  it("escapeCsvCell bảo vệ chống CSV formula injection và giữ đúng ngoặc kép/dấu phẩy", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('Xin chào, "LineFlow"')).toBe(
      '"Xin chào, ""LineFlow"""'
    );
  });

  it("exportTasksToCsv luôn gắn UTF-8 BOM để Excel hiển thị tiếng Việt chuẩn", () => {
    const mockTask: TaskItem = {
      id: "t-1",
      code: "LF-1",
      title: "Thiết kế đăng nhập Google, GitHub",
      description: "Hỗ trợ liên kết tài khoản",
      type: "STORY",
      status: "TODO",
      priority: "HIGH",
      storyPoints: 5,
      position: 0,
      labels: ["auth", "oauth"],
      dueDate: "2026-12-30T00:00:00.000Z",
      projectId: "p-1",
      sprintId: null,
      epicId: null,
      assigneeId: null,
      createdAt: "2026-12-26T00:00:00.000Z",
      updatedAt: "2026-12-26T00:00:00.000Z",
      assignee: { id: "u-2", name: "Nguyễn Văn A", email: "a@b.c", avatarUrl: null },
      subtasks: [],
    };

    const csv = exportTasksToCsv([mockTask]);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).toContain("LF-1");
    expect(csv).toContain('"Thiết kế đăng nhập Google, GitHub"');
    expect(csv).toContain("auth; oauth");
  });

  it("parseTasksCsv phân tích đúng file mẫu và báo lỗi rõ ràng cho dòng sai định dạng", () => {
    const sample = buildSampleImportCsv();
    const okResult = parseTasksCsv(sample);
    expect(okResult.errors).toHaveLength(0);
    expect(okResult.validRows).toHaveLength(2);
    expect(okResult.validRows[0].type).toBe("STORY");
    expect(okResult.validRows[0].storyPoints).toBe(5);
    expect(okResult.validRows[0].labels).toEqual(["auth", "frontend"]);

    const mixedCsv = [
      "title,type,status,priority,storyPoints,dueDate",
      "Công việc hợp lệ,BUG,IN_PROGRESS,URGENT,3,2026-12-31",
      "A,TASK,TODO,LOW,2,",
      "Điểm sai,TASK,TODO,LOW,999,",
      "Ngày sai,TASK,TODO,LOW,2,not-a-date",
    ].join("\n");

    const mixedResult = parseTasksCsv(mixedCsv);
    expect(mixedResult.validRows).toHaveLength(1);
    expect(mixedResult.errors).toHaveLength(3);
  });
});
