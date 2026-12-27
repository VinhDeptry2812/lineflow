import crypto from "crypto";

// Thời gian sống mặc định của mã đặt lại mật khẩu: 30 phút
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

// Sinh cặp token gốc (gửi qua email) và tokenHash SHA-256 (lưu trong database)
export function createPasswordResetTokenPair(): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  return { rawToken, tokenHash, expiresAt };
}

// Băm token gốc bằng SHA-256 để tra cứu an toàn trong database
export function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

// Kiểm tra bản ghi token có còn hiệu lực (chưa dùng và chưa hết hạn) hay không
export function isResetTokenValid(
  record: { expiresAt: Date; usedAt: Date | null } | null,
  now: Date = new Date()
): boolean {
  if (!record) return false;
  if (record.usedAt !== null) return false;
  return record.expiresAt.getTime() > now.getTime();
}
