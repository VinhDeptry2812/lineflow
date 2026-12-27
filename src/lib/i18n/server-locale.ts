// Đọc ngôn ngữ (en | vi) từ body request hoặc cookie lineflow_locale cho các AI API routes
import type { Locale } from "@/lib/i18n/dictionaries/en";

export function resolveRequestLocale(
  request: Request,
  bodyLocale?: unknown
): Locale {
  if (bodyLocale === "vi" || bodyLocale === "en") {
    return bodyLocale;
  }
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(/(?:^|;\s*)lineflow_locale=(en|vi)(?:;|$)/);
  if (match && (match[1] === "vi" || match[1] === "en")) {
    return match[1];
  }
  return "en";
}

export function getAiLanguageInstruction(locale: Locale): string {
  return locale === "vi"
    ? "Trả lời hoàn toàn bằng tiếng Việt rõ ràng, súc tích."
    : "Respond completely in clear, concise English.";
}
