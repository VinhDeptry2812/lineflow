import { describe, expect, it } from "vitest";
import { buildCalendarMonthDays } from "../calendar";

describe("Kiểm thử buildCalendarMonthDays (Seam 5)", () => {
  it("tạo đúng lưới tháng bắt đầu từ Thứ 2 và kết thúc vào Chủ nhật cho tháng 2 năm nhuận (2024)", () => {
    // Tháng 2/2024: 1/2/2024 là Thứ 5 -> cần 3 ngày đệm tháng 1 (29, 30, 31) và 3 ngày đệm tháng 3 (1, 2, 3) -> 35 ô
    const days = buildCalendarMonthDays(2024, 1, []);
    expect(days).toHaveLength(35);
    expect(days[0].dateKey).toBe("2024-01-29");
    expect(days[0].isCurrentMonth).toBe(false);
    expect(days[3].dateKey).toBe("2024-02-01");
    expect(days[3].isCurrentMonth).toBe(true);
    expect(days[31].dateKey).toBe("2024-02-29");
    expect(days[31].isCurrentMonth).toBe(true);
    expect(days[34].dateKey).toBe("2024-03-03");
    expect(days[34].isCurrentMonth).toBe(false);
  });

  it("gom đúng danh sách công việc theo ngày hạn chót (dueDate) và bỏ qua công việc không có dueDate", () => {
    const tasks = [
      { id: "t1", dueDate: "2026-05-15T10:30:00.000Z" },
      { id: "t2", dueDate: "2026-05-15" },
      { id: "t3", dueDate: null },
      { id: "t4", dueDate: "2026-05-20T00:00:00.000Z" },
    ];

    const days = buildCalendarMonthDays(2026, 4, tasks); // Tháng 5/2026 (monthIndex = 4)
    const may15 = days.find((d) => d.dateKey === "2026-05-15");
    const may20 = days.find((d) => d.dateKey === "2026-05-20");

    expect(may15?.tasks.map((t) => t.id)).toEqual(["t1", "t2"]);
    expect(may20?.tasks.map((t) => t.id)).toEqual(["t4"]);
  });

  it("luôn tạo số ô là bội số của 7 (28, 35 hoặc 42 ngày) cho mọi tháng", () => {
    for (let month = 0; month < 12; month++) {
      const days = buildCalendarMonthDays(2026, month, []);
      expect(days.length % 7).toBe(0);
      expect(days.length).toBeGreaterThanOrEqual(28);
      expect(days.length).toBeLessThanOrEqual(42);
    }
  });
});
