// Tiện ích dùng chung cho hệ thống LineFlow AI (AI SDK v6 + Gemini 2.5 Flash + Fallback an toàn)
import { google } from "@ai-sdk/google";

// Model mặc định thống nhất toàn hệ thống
export const AI_MODEL_ID = "gemini-2.5-flash";

// Kiểm tra đã cấu hình API key Gemini hay chưa
export function hasGeminiApiKey(): boolean {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
}

// Trả về instance model Gemini cho Vercel AI SDK v6
export function getGeminiModel() {
  return google(AI_MODEL_ID);
}

// Nhận diện lỗi thiếu API key hoặc vượt hạn mức quota (429) để tự động chuyển sang Demo Fallback
export function isAiQuotaOrKeyError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as {
    statusCode?: number;
    status?: number;
    code?: string | number;
    message?: string;
    cause?: unknown;
  };

  if (
    errObj.statusCode === 429 ||
    errObj.status === 429 ||
    errObj.statusCode === 401 ||
    errObj.statusCode === 403 ||
    errObj.code === 429
  ) {
    return true;
  }

  const msg = String(errObj.message ?? error).toLowerCase();
  const patterns = [
    "429",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "api key",
    "api_key",
    "permission_denied",
    "unauthenticated",
  ];

  if (patterns.some((p) => msg.includes(p))) {
    return true;
  }

  if (errObj.cause && errObj.cause !== error) {
    return isAiQuotaOrKeyError(errObj.cause);
  }

  return false;
}

// Chuẩn hóa chuỗi tiếng Việt (bỏ dấu, chữ thường, tách từ) để so khớp tương đồng
export function normalizeVietnameseText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Các từ dừng (stopwords) phổ biến tiếng Việt & tiếng Anh khi so sánh trùng lặp task
const STOP_WORDS = new Set([
  "va",
  "cua",
  "cho",
  "voi",
  "trong",
  "cac",
  "mot",
  "nhung",
  "tren",
  "duoi",
  "theo",
  "tu",
  "den",
  "la",
  "bi",
  "duoc",
  "lam",
  "tao",
  "them",
  "sua",
  "cap",
  "nhat",
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "add",
  "fix",
  "update",
]);

function tokenizeForSimilarity(text: string): Set<string> {
  const normalized = normalizeVietnameseText(text);
  const tokens = normalized
    .split(" ")
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

export interface SimilarTaskMatch {
  id: string;
  code: string;
  title: string;
  status: string;
  similarity: number; // Phần trăm tương đồng 0..100
}

// Tìm các công việc có tiêu đề gần giống/trùng lặp trong cùng dự án (dùng hệ số Jaccard)
export function findSimilarTasks(
  targetTitle: string,
  existingTasks: Array<{ id: string; code: string; title: string; status: string }>,
  options?: { excludeTaskId?: string; minSimilarity?: number; limit?: number }
): SimilarTaskMatch[] {
  const minSimilarity = options?.minSimilarity ?? 40;
  const limit = options?.limit ?? 3;
  const targetTokens = tokenizeForSimilarity(targetTitle);

  if (targetTokens.size === 0) return [];

  const matches: SimilarTaskMatch[] = [];

  for (const task of existingTasks) {
    if (options?.excludeTaskId && task.id === options.excludeTaskId) continue;
    const candidateTokens = tokenizeForSimilarity(task.title);
    if (candidateTokens.size === 0) continue;

    let intersection = 0;
    for (const token of targetTokens) {
      if (candidateTokens.has(token)) intersection++;
    }

    const union = new Set([...targetTokens, ...candidateTokens]).size;
    if (union === 0) continue;

    const similarity = Math.round((intersection / union) * 100);
    if (similarity >= minSimilarity) {
      matches.push({
        id: task.id,
        code: task.code,
        title: task.title,
        status: task.status,
        similarity,
      });
    }
  }

  return matches
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}
