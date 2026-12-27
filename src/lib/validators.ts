import { z } from "zod";

// Cho phép mã loại công việc và trạng thái động (chữ in hoa/số/gạch dưới) để hỗ trợ Custom Status & Custom Issue Type
export const issueTypeSchema = z
  .string()
  .trim()
  .min(1, "Loại công việc không được để trống")
  .max(32, "Mã loại công việc tối đa 32 ký tự");
export const taskStatusSchema = z
  .string()
  .trim()
  .min(1, "Trạng thái không được để trống")
  .max(32, "Mã trạng thái tối đa 32 ký tự");
export const taskPrioritySchema = z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]);
export const sprintStatusSchema = z.enum(["PLANNING", "ACTIVE", "COMPLETED"]);
export const taskLinkTypeSchema = z.enum([
  "BLOCKS",
  "IS_BLOCKED_BY",
  "RELATES_TO",
  "DUPLICATES",
]);

// Schema kiểm tra dữ liệu một công việc khi tạo mới
export const incomingTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Tiêu đề công việc không được để trống")
    .max(200, "Tiêu đề công việc tối đa 200 ký tự"),
  description: z.string().max(10000, "Mô tả quá dài").optional().nullable(),
  type: issueTypeSchema.optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  storyPoints: z
    .number()
    .int("Story Points phải là số nguyên")
    .min(0, "Story Points không được âm")
    .max(100, "Story Points tối đa là 100")
    .optional()
    .nullable(),
  estimatedHours: z
    .number()
    .min(0, "Số giờ ước lượng không được âm")
    .max(1000, "Số giờ ước lượng tối đa là 1000")
    .optional()
    .nullable(),
  sprintId: z.string().min(1).optional().nullable(),
  epicId: z.string().min(1).optional().nullable(),
  labels: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  assigneeId: z.string().min(1).optional().nullable(),
  subtasks: z.array(z.string().trim().min(1).max(200)).max(30).optional(),
});

// Schema payload cho POST /api/tasks (tạo 1 task hoặc hàng loạt từ AI)
export const createTasksPayloadSchema = z
  .object({
    projectId: z.string().trim().min(1, "Thiếu mã dự án (projectId)"),
    task: incomingTaskSchema.optional(),
    tasks: z.array(incomingTaskSchema).max(50, "Tối đa tạo 50 công việc một lúc").optional(),
  })
  .refine(
    (data) => Boolean(data.task) || (Array.isArray(data.tasks) && data.tasks.length > 0),
    { message: "Cần truyền ít nhất một công việc hợp lệ" }
  );

// Schema payload cho PATCH /api/tasks/reorder
export const reorderTasksSchema = z.object({
  projectId: z.string().trim().min(1, "Thiếu mã dự án (projectId)"),
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1, "Thiếu mã công việc"),
        status: taskStatusSchema,
        position: z.number().int().min(0),
      })
    )
    .min(1, "Danh sách sắp xếp không được rỗng")
    .max(500, "Danh sách sắp xếp quá lớn"),
});

// Schema payload cho POST /api/sprints
export const createSprintSchema = z.object({
  projectId: z.string().trim().min(1, "Thiếu mã dự án (projectId)"),
  name: z
    .string()
    .trim()
    .min(1, "Tên Sprint không được để trống")
    .max(120, "Tên Sprint tối đa 120 ký tự"),
  goal: z.string().trim().max(500, "Mục tiêu Sprint tối đa 500 ký tự").optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
});

// Schema payload cho POST /api/tasks/[id]/links
export const createTaskLinkSchema = z.object({
  targetTaskId: z.string().trim().min(1, "Thiếu công việc đích cần liên kết"),
  type: taskLinkTypeSchema,
});

// Schema payload cho POST /api/tasks/[id]/comments
export const createCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Nội dung bình luận không được để trống")
    .max(5000, "Bình luận tối đa 5000 ký tự"),
});

// Schema payload cho POST /api/tasks/bulk (thao tác hàng loạt trên ListView)
export const bulkTaskActionSchema = z
  .object({
    taskIds: z
      .array(z.string().trim().min(1, "Mã công việc không hợp lệ"))
      .min(1, "Cần chọn ít nhất một công việc")
      .max(100, "Tối đa thao tác 100 công việc cùng lúc"),
    action: z.enum(["update", "delete"]),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    sprintId: z.string().trim().min(1).nullable().optional(),
  })
  .refine(
    (data) =>
      data.action === "delete" ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.sprintId !== undefined,
    { message: "Cần chọn ít nhất một trường để cập nhật hàng loạt" }
  );

// Trích xuất phần số thứ tự từ mã công việc (ví dụ: "LF-12" -> 12)
export function parseTaskCodeNumber(code: string): number {
  const match = /-(\d+)$/.exec(code.trim());
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

// Trích xuất thông điệp lỗi tiếng Việt ngắn gọn từ ZodError
export function formatZodError(error: z.ZodError): string {
  const firstIssue = error.issues[0];
  return firstIssue?.message || "Dữ liệu đầu vào không hợp lệ";
}
