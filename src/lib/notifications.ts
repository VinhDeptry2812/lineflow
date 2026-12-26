// Các loại thông báo In-App khớp với enum NotificationType trong Prisma Schema
export type AppNotificationType =
  | "TASK_ASSIGNED"
  | "TASK_COMMENTED"
  | "MENTIONED"
  | "TASK_STATUS_CHANGED"
  | "TASK_BLOCKED";

export interface BuildNotificationEventsInput {
  type: AppNotificationType;
  actorId: string;
  recipientIds: Array<string | null | undefined>;
  title: string;
  message: string;
  taskId?: string | null;
  link?: string | null;
}

export interface NotificationCreatePayload {
  userId: string;
  type: AppNotificationType;
  title: string;
  message: string;
  taskId?: string | null;
  link?: string | null;
}

// Tạo danh sách payload thông báo hợp lệ: loại bỏ người tự thao tác, ID rỗng và trùng lặp
export function buildNotificationEvents(
  input: BuildNotificationEventsInput
): NotificationCreatePayload[] {
  const uniqueRecipients = new Set<string>();

  for (const rawId of input.recipientIds) {
    const id = rawId?.trim();
    if (!id || id === input.actorId) continue;
    uniqueRecipients.add(id);
  }

  return Array.from(uniqueRecipients).map((userId) => ({
    userId,
    type: input.type,
    title: input.title,
    message: input.message,
    ...(input.taskId !== undefined ? { taskId: input.taskId } : {}),
    ...(input.link !== undefined ? { link: input.link } : {}),
  }));
}
