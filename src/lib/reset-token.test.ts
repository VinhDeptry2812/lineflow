import { describe, expect, it } from "vitest";
import {
  createPasswordResetTokenPair,
  hashResetToken,
  isResetTokenValid,
} from "./reset-token";

describe("Password reset token helpers", () => {
  it("sinh rawToken 64 ký tự hex và tokenHash SHA-256 nhất quán", () => {
    const pair = createPasswordResetTokenPair();
    expect(pair.rawToken).toMatch(/^[a-f0-9]{64}$/);
    expect(pair.tokenHash).toBe(hashResetToken(pair.rawToken));
    expect(pair.tokenHash).not.toBe(pair.rawToken);
    expect(pair.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("kiểm tra chính xác trạng thái còn hạn, hết hạn và đã sử dụng", () => {
    const now = new Date("2026-12-27T10:00:00.000Z");
    expect(
      isResetTokenValid(
        { expiresAt: new Date("2026-12-27T10:30:00.000Z"), usedAt: null },
        now
      )
    ).toBe(true);

    // Đã dùng trước đó -> không hợp lệ
    expect(
      isResetTokenValid(
        {
          expiresAt: new Date("2026-12-27T10:30:00.000Z"),
          usedAt: new Date("2026-12-27T09:55:00.000Z"),
        },
        now
      )
    ).toBe(false);

    // Đã hết hạn -> không hợp lệ
    expect(
      isResetTokenValid(
        { expiresAt: new Date("2026-12-27T09:59:59.000Z"), usedAt: null },
        now
      )
    ).toBe(false);

    expect(isResetTokenValid(null, now)).toBe(false);
  });
});
