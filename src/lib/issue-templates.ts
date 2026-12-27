// Bộ khung mẫu Markdown tiếng Việt cho từng loại Issue (Bug, Story, Epic, Task)
import type { IssueTypeValue } from "@/types/app";

export const ISSUE_TEMPLATES: Record<IssueTypeValue, string> = {
  BUG: [
    "### Mô tả lỗi",
    "- Mô tả ngắn gọn hiện tượng đang xảy ra.",
    "",
    "### Các bước tái hiện",
    "1. Đi tới trang / chức năng...",
    "2. Thao tác...",
    "3. Quan sát lỗi...",
    "",
    "### Kết quả mong đợi vs Thực tế",
    "- **Mong đợi:** ...",
    "- **Thực tế:** ...",
  ].join("\n"),

  STORY: [
    "### User Story",
    "- **Với vai trò** [người dùng], **tôi muốn** [tính năng] **để** [giá trị mang lại].",
    "",
    "### Tiêu chí nghiệm thu (Acceptance Criteria)",
    "- [ ] Tiêu chí 1",
    "- [ ] Tiêu chí 2",
    "- [ ] Hoạt động tốt trên cả Light Mode và Dark Mode",
  ].join("\n"),

  EPIC: [
    "### Mục tiêu Epic",
    "- Nêu mục tiêu kinh doanh / kỹ thuật chính của Epic này.",
    "",
    "### Phạm vi triển khai",
    "- Bao gồm: ...",
    "- Ngoài phạm vi: ...",
    "",
    "### Chỉ số thành công",
    "- KPI / kết quả kỳ vọng sau khi hoàn tất.",
  ].join("\n"),

  TASK: [
    "### Mục tiêu công việc",
    "- Mô tả đầu việc cần thực hiện.",
    "",
    "### Checklist hoàn thành",
    "- [ ] Triển khai mã nguồn",
    "- [ ] Kiểm thử các trường hợp biên",
  ].join("\n"),
};

// Kiểm tra xem nội dung hiện tại có đang trống hoặc trùng một mẫu mặc định nào không
export function isDefaultTemplateOrEmpty(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return Object.values(ISSUE_TEMPLATES).some((tpl) => tpl.trim() === trimmed);
}
