import { describe, expect, it } from "vitest";
import { evaluatePasswordStrength } from "../password-strength";

describe("Kiểm thử evaluatePasswordStrength (Seam 4)", () => {
  it("trả về mức 0 khi mật khẩu rỗng", () => {
    const res = evaluatePasswordStrength("");
    expect(res.score).toBe(0);
    expect(res.label).toBe("Chưa nhập");
  });

  it("đánh giá mật khẩu ngắn hoặc quá đơn giản là Yếu (mức 1)", () => {
    const res = evaluatePasswordStrength("12345");
    expect(res.score).toBe(1);
    expect(res.label).toBe("Yếu");
  });

  it("đánh giá mật khẩu đủ 6+ ký tự có chữ và số là Trung bình (mức 2)", () => {
    const res = evaluatePasswordStrength("abc123");
    expect(res.score).toBe(2);
    expect(res.label).toBe("Trung bình");
  });

  it("đánh giá mật khẩu 8+ ký tự có chữ hoa, thường và số là Tốt (mức 3)", () => {
    const res = evaluatePasswordStrength("Lineflow123");
    expect(res.score).toBe(3);
    expect(res.label).toBe("Tốt");
  });

  it("đánh giá mật khẩu 10+ ký tự đủ hoa, thường, số và ký tự đặc biệt là Mạnh (mức 4)", () => {
    const res = evaluatePasswordStrength("LineFlow@2026!");
    expect(res.score).toBe(4);
    expect(res.label).toBe("Mạnh");
  });
});
