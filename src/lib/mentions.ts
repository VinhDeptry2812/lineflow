// Tiện ích phân tích cú pháp @mention trong bình luận công việc

// Định dạng chuẩn được chèn từ autocomplete: @[Tên Hiển Thị](userId)
const MENTION_TOKEN_REGEX = /@\[([^\]]+)\]\(([a-zA-Z0-9_-]+)\)/g;

/**
 * Trích xuất danh sách userId duy nhất được nhắc tên trong nội dung bình luận.
 */
export function extractMentionedUserIds(content: string): string[] {
  const ids = new Set<string>();
  for (const match of content.matchAll(MENTION_TOKEN_REGEX)) {
    if (match[2]) {
      ids.add(match[2]);
    }
  }
  return Array.from(ids);
}

/**
 * Chuyển chuỗi @[Tên](userId) thành @Tên dễ đọc khi hiển thị thông báo hoặc Markdown.
 */
export function formatMentionText(content: string): string {
  return content.replace(MENTION_TOKEN_REGEX, "**@$1**");
}
