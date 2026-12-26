import { describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimitStore } from "../rate-limit";

describe("Kiểm thử checkRateLimit (Production Seam 1)", () => {
  it("cho phép request trong ngưỡng và chặn khi vượt giới hạn", () => {
    resetRateLimitStore();
    const now = 1_700_000_000_000;

    const r1 = checkRateLimit("ip:1.2.3.4", 2, 60_000, now);
    const r2 = checkRateLimit("ip:1.2.3.4", 2, 60_000, now + 1000);
    const r3 = checkRateLimit("ip:1.2.3.4", 2, 60_000, now + 2000);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tách biệt hạn mức giữa các khóa (IP / User) khác nhau", () => {
    resetRateLimitStore();
    const now = 1_700_000_000_000;

    expect(checkRateLimit("user:A", 1, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit("user:A", 1, 60_000, now + 500).allowed).toBe(false);
    expect(checkRateLimit("user:B", 1, 60_000, now + 500).allowed).toBe(true);
  });

  it("tự động mở khóa lại sau khi hết cửa sổ thời gian", () => {
    resetRateLimitStore();
    const now = 1_700_000_000_000;

    expect(checkRateLimit("ip:9.9.9.9", 1, 10_000, now).allowed).toBe(true);
    expect(checkRateLimit("ip:9.9.9.9", 1, 10_000, now + 5_000).allowed).toBe(false);
    expect(checkRateLimit("ip:9.9.9.9", 1, 10_000, now + 10_001).allowed).toBe(true);
  });
});
