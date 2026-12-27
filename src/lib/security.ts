// Kiểm tra và làm sạch URL ảnh đại diện (chỉ cho phép giao thức http/https an toàn)
export function sanitizeAvatarUrl(rawUrl?: string | null): string | null {
  if (rawUrl === undefined || rawUrl === null) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.length > 500) {
    throw new Error("Đường dẫn ảnh đại diện quá dài (tối đa 500 ký tự)");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Đường dẫn ảnh đại diện không đúng định dạng URL");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Ảnh đại diện chỉ hỗ trợ giao thức http:// hoặc https://");
  }

  return parsed.toString();
}

// Tạo chuỗi Content-Security-Policy chuẩn Production tương thích Next.js, Cloudinary, DiceBear & OAuth
export function buildProductionCsp(): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "form-action 'self' https://accounts.google.com https://github.com",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://res.cloudinary.com https://api.dicebear.com https://lh3.googleusercontent.com https://avatars.githubusercontent.com",
    "connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com",
  ].join("; ");
}
