// Định nghĩa kiểu dữ liệu dùng chung cho giao diện LineFlow AI

export type RoleType = "OWNER" | "ADMIN" | "MANAGER" | "MEMBER" | "VIEWER";
export type TaskStatusType = string;
export type TaskPriorityType = "URGENT" | "HIGH" | "MEDIUM" | "LOW";
export type IssueTypeValue = string;
export type SprintStatusType = "PLANNING" | "ACTIVE" | "COMPLETED";
export type TaskLinkTypeValue = "BLOCKS" | "IS_BLOCKED_BY" | "RELATES_TO" | "DUPLICATES";
export type NotificationTypeValue =
  | "TASK_ASSIGNED"
  | "MENTIONED"
  | "TASK_COMMENTED"
  | "TASK_STATUS_CHANGED"
  | "TASK_BLOCKED";

export interface UserSummary {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string | null;
  jobTitle?: string | null;
  department?: string | null;
}

export interface WorkspaceAuditLogItem {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
  actor: { id: string; name: string; email?: string; avatarUrl?: string | null };
}

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
  taskId: string;
  assigneeId?: string | null;
  assignee?: UserSummary | null;
  dueDate?: string | null;
}

export interface TaskWatcherItem {
  id: string;
  taskId: string;
  userId: string;
  createdAt: string;
  user: UserSummary;
}

export interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  author: UserSummary;
}

export interface ActivityItem {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
  actor: { id: string; name: string };
}

export interface AttachmentItem {
  id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  publicId?: string | null;
  taskId: string;
  createdAt: string;
  uploader?: UserSummary;
}

export interface LinkedTaskSummary {
  id: string;
  code: string;
  title: string;
  status: TaskStatusType;
  type: IssueTypeValue;
}

export interface TaskLinkItem {
  id: string;
  type: TaskLinkTypeValue;
  sourceTaskId: string;
  targetTaskId: string;
  sourceTask?: LinkedTaskSummary;
  targetTask?: LinkedTaskSummary;
}

export interface SprintItem {
  id: string;
  name: string;
  goal: string | null;
  status: SprintStatusType;
  startDate: string | null;
  endDate: string | null;
  projectId: string;
  createdAt?: string;
}

export interface NotificationItem {
  id: string;
  type: NotificationTypeValue;
  title: string;
  message: string;
  isRead: boolean;
  taskId: string | null;
  createdAt: string;
  actor: UserSummary | null;
  task?: { id: string; code: string; title: string; projectId: string } | null;
}

export interface WorkspaceInvitationItem {
  id: string;
  token: string;
  email: string | null;
  role: RoleType;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
  invitedBy?: UserSummary;
}

export interface WorklogItem {
  id: string;
  hours: number;
  note: string | null;
  loggedAt: string;
  taskId: string;
  userId: string;
  user?: UserSummary;
}

export interface TaskItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  type: IssueTypeValue;
  status: TaskStatusType;
  priority: TaskPriorityType;
  storyPoints: number | null;
  estimatedHours?: number | null;
  loggedHours?: number;
  position: number;
  labels: string[];
  startDate?: string | null;
  dueDate: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  deletedAt?: string | null;
  projectId: string;
  createdAt?: string;
  updatedAt?: string;
  sprintId: string | null;
  epicId: string | null;
  epic?: { id: string; code: string; title: string } | null;
  sprint?: { id: string; name: string; status: SprintStatusType } | null;
  assigneeId: string | null;
  assignee: UserSummary | null;
  subtasks: SubtaskItem[];
  outgoingLinks?: TaskLinkItem[];
  incomingLinks?: TaskLinkItem[];
  attachments?: AttachmentItem[];
  watchers?: TaskWatcherItem[];
  _count?: { comments: number; attachments?: number; epicChildren?: number; watchers?: number };
}

export interface ProjectIntegrationsSummary {
  discord: {
    enabled: boolean;
    configured: boolean;
    maskedUrl: string;
  };
  telegram: {
    enabled: boolean;
    configured: boolean;
    maskedToken: string;
    chatId: string;
  };
  events: {
    taskCreated: boolean;
    taskStatusChanged: boolean;
    sprintCompleted: boolean;
  };
}

export interface ProjectItem {
  id: string;
  name: string;
  key: string;
  description: string | null;
  workflowConfig?: Record<string, unknown> | null;
  customStatuses?: unknown[] | null;
  customIssueTypes?: unknown[] | null;
  integrationsSummary?: ProjectIntegrationsSummary | null;
  workspaceId: string;
}

export interface WorkspaceMemberItem {
  id: string;
  role: RoleType;
  user: UserSummary;
}

export interface WorkspaceItem {
  id: string;
  name: string;
  slug: string;
  currentUserRole: RoleType;
  projects: ProjectItem[];
  members: WorkspaceMemberItem[];
}

// Nhãn hiển thị tiếng Việt cho các cột trạng thái
export const STATUS_COLUMNS: {
  id: TaskStatusType;
  label: string;
  dotColor: string;
}[] = [
  { id: "BACKLOG", label: "Backlog", dotColor: "bg-zinc-400" },
  { id: "TODO", label: "Cần làm", dotColor: "bg-amber-400" },
  { id: "IN_PROGRESS", label: "Đang làm", dotColor: "bg-indigo-500" },
  { id: "DONE", label: "Hoàn thành", dotColor: "bg-emerald-500" },
];

// Cấu hình màu sắc và nhãn tiếng Việt cho độ ưu tiên (đạt chuẩn tương phản WCAG cả Sáng & Tối)
export const PRIORITY_META: Record<
  TaskPriorityType,
  { label: string; badgeClass: string }
> = {
  URGENT: {
    label: "Khẩn cấp",
    badgeClass:
      "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  HIGH: {
    label: "Cao",
    badgeClass:
      "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  },
  MEDIUM: {
    label: "Trung bình",
    badgeClass:
      "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  LOW: {
    label: "Thấp",
    badgeClass:
      "bg-slate-500/15 text-slate-700 dark:text-zinc-300 border-slate-400/30 dark:border-zinc-500/30",
  },
};

// Cấu hình nhãn và màu sắc cho loại Issue (Epic, Story, Task, Bug)
export const ISSUE_TYPE_META: Record<
  IssueTypeValue,
  { label: string; badgeClass: string; shortLabel: string }
> = {
  EPIC: {
    label: "Epic",
    shortLabel: "EPIC",
    badgeClass:
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
  },
  STORY: {
    label: "Story",
    shortLabel: "STORY",
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  TASK: {
    label: "Task",
    shortLabel: "TASK",
    badgeClass:
      "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
  BUG: {
    label: "Lỗi (Bug)",
    shortLabel: "BUG",
    badgeClass:
      "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
};

// Cấu hình nhãn cho trạng thái Sprint
export const SPRINT_STATUS_META: Record<
  SprintStatusType,
  { label: string; badgeClass: string }
> = {
  PLANNING: {
    label: "Đang lập kế hoạch",
    badgeClass:
      "bg-slate-500/15 text-slate-700 dark:text-zinc-300 border-slate-400/30 dark:border-zinc-500/30",
  },
  ACTIVE: {
    label: "Đang chạy",
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
  },
  COMPLETED: {
    label: "Đã hoàn thành",
    badgeClass:
      "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
};

// Cấu hình nhãn cho liên kết phụ thuộc giữa các Task
export const TASK_LINK_META: Record<
  TaskLinkTypeValue,
  { label: string; inverseLabel: string }
> = {
  BLOCKS: { label: "Đang chặn", inverseLabel: "Bị chặn bởi" },
  IS_BLOCKED_BY: { label: "Bị chặn bởi", inverseLabel: "Đang chặn" },
  RELATES_TO: { label: "Liên quan đến", inverseLabel: "Liên quan đến" },
  DUPLICATES: { label: "Trùng lặp với", inverseLabel: "Bị trùng bởi" },
};

// Thang điểm Fibonacci tiêu chuẩn cho Story Points
export const STORY_POINTS_OPTIONS = [1, 2, 3, 5, 8, 13];

// Alias tương thích cho các module CSV / Burndown
export type TaskStatusValue = TaskStatusType;
export type TaskPriorityValue = TaskPriorityType;

// Cấu trúc bộ lọc được lưu trong SavedView
export interface SavedViewFilters {
  searchQuery?: string;
  statusFilter?: string;
  priorityFilter?: string;
  assigneeFilter?: string;
  typeFilter?: string;
  epicFilter?: string;
  labelFilter?: string;
  overdueOnly?: boolean;
}

// Chế độ xem bộ lọc đã lưu hiển thị trên Sidebar
export interface SavedViewItem {
  id: string;
  name: string;
  icon: string;
  filters: SavedViewFilters;
  isShared: boolean;
  workspaceId: string;
  projectId: string | null;
  creatorId: string;
  creator?: {
    id: string;
    name: string;
  };
}
