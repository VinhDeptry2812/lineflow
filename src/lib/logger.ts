// Bộ ghi log JSON có cấu trúc và tiện ích đo lường Server-Timing cho Observability

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface StructuredLogPayload {
  event: string;
  requestId?: string;
  entryPoint?: string;
  route?: string;
  method?: string;
  statusClass?: "2xx" | "3xx" | "4xx" | "5xx";
  durationMs?: number;
  [key: string]: unknown;
}

// Danh sách khóa nhạy cảm không bao giờ được ghi ra log
const SENSITIVE_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "secret",
  "authorization",
  "cookie",
  "apiKey",
  "api_key",
]);

// Lọc bỏ các trường nhạy cảm trước khi xuất JSON log
function sanitizePayload(payload: StructuredLogPayload): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      clean[key] = "[REDACTED]";
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

// Quy đổi mã HTTP status sang nhóm cố định để tránh bùng nổ cardinality
export function toStatusClass(status: number): "2xx" | "3xx" | "4xx" | "5xx" {
  if (status >= 500) return "5xx";
  if (status >= 400) return "4xx";
  if (status >= 300) return "3xx";
  return "2xx";
}

// Xuất một dòng log JSON có cấu trúc kèm timestamp ISO
export function logEvent(level: LogLevel, payload: StructuredLogPayload) {
  if (level === "debug" && process.env.NODE_ENV === "production") {
    return;
  }

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    ...sanitizePayload(payload),
  };

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

// Lấy hoặc tạo mới Correlation ID (x-request-id) cho mỗi HTTP request
export function getOrCreateRequestId(request?: Request): string {
  const incoming = request?.headers.get("x-request-id")?.trim();
  if (incoming && incoming.length <= 128) {
    return incoming;
  }
  return crypto.randomUUID();
}

// Tạo chuỗi header Server-Timing chuẩn W3C (ví dụ: db;dur=14.2, total;dur=38.5)
export function buildServerTimingHeader(
  metrics: Array<{ name: string; durMs: number; desc?: string }>
): string {
  return metrics
    .filter((m) => Number.isFinite(m.durMs) && m.durMs >= 0)
    .map((m) => {
      const safeName = m.name.replace(/[^a-zA-Z0-9_-]/g, "_");
      const dur = Math.round(m.durMs * 10) / 10;
      return m.desc
        ? `${safeName};dur=${dur};desc="${m.desc.replace(/"/g, "'")}"`
        : `${safeName};dur=${dur}`;
    })
    .join(", ");
}
