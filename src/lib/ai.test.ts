import { describe, expect, it } from "vitest";
import {
  findSimilarTasks,
  isAiQuotaOrKeyError,
  normalizeVietnameseText,
} from "./ai";
import { buildServerTimingHeader, toStatusClass } from "./logger";

describe("AI Helpers & Similarity", () => {
  it("nhận diện chính xác các lỗi quota 429 và thiếu API key", () => {
    expect(isAiQuotaOrKeyError({ statusCode: 429, message: "Too Many Requests" })).toBe(true);
    expect(isAiQuotaOrKeyError(new Error("RESOURCE_EXHAUSTED: quota exceeded"))).toBe(true);
    expect(isAiQuotaOrKeyError(new Error("Invalid API_KEY provided"))).toBe(true);
    expect(isAiQuotaOrKeyError(new Error("Network socket closed"))).toBe(false);
    expect(isAiQuotaOrKeyError(null)).toBe(false);
  });

  it("chuẩn hóa chuỗi tiếng Việt có dấu chính xác", () => {
    expect(normalizeVietnameseText("Đăng nhập bằng Google & GitHub!")).toBe(
      "dang nhap bang google github"
    );
  });

  it("phát hiện chính xác công việc có tiêu đề tương tự/trùng lặp", () => {
    const existing = [
      { id: "1", code: "LF-1", title: "Xây dựng đăng nhập Google OAuth cho người dùng", status: "DONE" },
      { id: "2", code: "LF-2", title: "Tối ưu biểu đồ Sprint Burndown", status: "IN_PROGRESS" },
      { id: "3", code: "LF-3", title: "Sửa lỗi giao diện Dark Mode trên lịch", status: "TODO" },
    ];

    const matches = findSimilarTasks("Tích hợp đăng nhập Google OAuth người dùng", existing, {
      minSimilarity: 40,
    });
    expect(matches.length).toBe(1);
    expect(matches[0].code).toBe("LF-1");
    expect(matches[0].similarity).toBeGreaterThanOrEqual(50);

    // Không tự khớp chính task đang mở khi truyền excludeTaskId
    const excluded = findSimilarTasks("Tối ưu biểu đồ Sprint Burndown", existing, {
      excludeTaskId: "2",
    });
    expect(excluded.length).toBe(0);
  });
});

describe("Observability Logger Helpers", () => {
  it("tạo chuỗi Server-Timing đúng chuẩn W3C", () => {
    const header = buildServerTimingHeader([
      { name: "db", durMs: 12.456 },
      { name: "total", durMs: 40.12, desc: "Tong thoi gian" },
    ]);
    expect(header).toBe('db;dur=12.5, total;dur=40.1;desc="Tong thoi gian"');
  });

  it("quy đổi HTTP status sang nhóm cố định", () => {
    expect(toStatusClass(200)).toBe("2xx");
    expect(toStatusClass(302)).toBe("3xx");
    expect(toStatusClass(429)).toBe("4xx");
    expect(toStatusClass(503)).toBe("5xx");
  });
});
