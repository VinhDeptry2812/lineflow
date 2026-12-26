interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

// Bộ nhớ tạm lưu hạn mức request theo cửa sổ cố định (tự dọn rác khi vượt ngưỡng)
const rateLimitStore = new Map<string, RateLimitBucket>();
const MAX_STORE_ENTRIES = 5000;

function cleanupExpiredBuckets(now: number) {
  if (rateLimitStore.size < MAX_STORE_ENTRIES) return;
  for (const [key, bucket] of rateLimitStore.entries()) {
    if (bucket.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}

// Kiểm tra và cập nhật hạn mức tần suất theo key (IP hoặc userId)
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  cleanupExpiredBuckets(now);

  const existing = rateLimitStore.get(key);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: 0,
  };
}

// Trích xuất địa chỉ IP client an toàn từ Request headers (tương thích Vercel / Proxy)
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

// Xóa bộ đệm phục vụ unit test
export function resetRateLimitStore(): void {
  rateLimitStore.clear();
}
