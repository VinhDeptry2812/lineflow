import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Danh sách 16 mã quyền chi tiết theo kiến trúc Capability-based RBAC Pro
export type Permission =
  | "workspace:delete"
  | "workspace:transfer_ownership"
  | "workspace:settings"
  | "member:manage"
  | "audit:read"
  | "project:create"
  | "project:delete"
  | "project:settings"
  | "sprint:manage"
  | "task:create"
  | "task:edit"
  | "task:delete_any"
  | "task:restore"
  | "task:permanent_delete"
  | "task:import_csv"
  | "comment:create"
  | "worklog:create"
  | "ai:read"
  | "ai:mutate";

export type AppRole = "OWNER" | "ADMIN" | "MANAGER" | "MEMBER" | "VIEWER";

// Thứ bậc vai trò phục vụ kiểm tra nâng/hạ quyền an toàn
export const ROLE_RANK: Record<AppRole, number> = {
  OWNER: 5,
  ADMIN: 4,
  MANAGER: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export interface RoleMeta {
  id: AppRole;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  badgeClass: string;
  dotClass: string;
}

export const ROLE_META: Record<AppRole, RoleMeta> = {
  OWNER: {
    id: "OWNER",
    labelVi: "Chủ sở hữu",
    labelEn: "Owner",
    descVi: "Toàn quyền tuyệt đối, xóa Workspace & chuyển quyền sở hữu",
    descEn: "Full control, delete workspace & transfer ownership",
    badgeClass:
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
    dotClass: "bg-violet-500",
  },
  ADMIN: {
    id: "ADMIN",
    labelVi: "Quản trị viên",
    labelEn: "Admin",
    descVi: "Quản lý thành viên, tạo/xóa dự án & xem nhật ký bảo mật",
    descEn: "Manage members, create/delete projects & view audit logs",
    badgeClass:
      "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    dotClass: "bg-indigo-500",
  },
  MANAGER: {
    id: "MANAGER",
    labelVi: "Quản lý dự án",
    labelEn: "Manager",
    descVi: "Cấu hình Workflow/Status/Issue, quản lý Sprint, Bulk & Thùng rác",
    descEn: "Configure workflows/statuses/types, manage sprints, bulk & trash",
    badgeClass:
      "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    dotClass: "bg-sky-500",
  },
  MEMBER: {
    id: "MEMBER",
    labelVi: "Thành viên",
    labelEn: "Member",
    descVi: "Tạo/sửa/kéo-thả Task, Subtask, Worklog, bình luận & AI",
    descEn: "Create/edit/move tasks, subtasks, worklogs, comments & AI",
    badgeClass:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    dotClass: "bg-emerald-500",
  },
  VIEWER: {
    id: "VIEWER",
    labelVi: "Chỉ xem",
    labelEn: "Viewer",
    descVi: "Chỉ xem dữ liệu dự án và hỏi đáp AI ở chế độ chỉ đọc",
    descEn: "Read-only access to project data and AI Q&A",
    badgeClass:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    dotClass: "bg-amber-500",
  },
};

// Ma trận quyền chuẩn dùng chung cho cả Backend API lẫn bảng hiển thị UI
export const ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  OWNER: [
    "workspace:delete",
    "workspace:transfer_ownership",
    "workspace:settings",
    "member:manage",
    "audit:read",
    "project:create",
    "project:delete",
    "project:settings",
    "sprint:manage",
    "task:create",
    "task:edit",
    "task:delete_any",
    "task:restore",
    "task:permanent_delete",
    "task:import_csv",
    "comment:create",
    "worklog:create",
    "ai:read",
    "ai:mutate",
  ],
  ADMIN: [
    "workspace:settings",
    "member:manage",
    "audit:read",
    "project:create",
    "project:delete",
    "project:settings",
    "sprint:manage",
    "task:create",
    "task:edit",
    "task:delete_any",
    "task:restore",
    "task:permanent_delete",
    "task:import_csv",
    "comment:create",
    "worklog:create",
    "ai:read",
    "ai:mutate",
  ],
  MANAGER: [
    "project:settings",
    "sprint:manage",
    "task:create",
    "task:edit",
    "task:delete_any",
    "task:restore",
    "task:import_csv",
    "comment:create",
    "worklog:create",
    "ai:read",
    "ai:mutate",
  ],
  MEMBER: [
    "task:create",
    "task:edit",
    "comment:create",
    "worklog:create",
    "ai:read",
    "ai:mutate",
  ],
  VIEWER: ["ai:read"],
};

// Danh sách các hàng hiển thị trong Bảng Ma trận Quyền (MembersModal Tab 2)
export const PERMISSION_MATRIX_ROWS: Array<{
  permission: Permission;
  groupVi: string;
  groupEn: string;
  labelVi: string;
  labelEn: string;
}> = [
  {
    permission: "workspace:delete",
    groupVi: "Workspace",
    groupEn: "Workspace",
    labelVi: "Xóa Workspace",
    labelEn: "Delete Workspace",
  },
  {
    permission: "workspace:transfer_ownership",
    groupVi: "Workspace",
    groupEn: "Workspace",
    labelVi: "Chuyển quyền Chủ sở hữu (Owner)",
    labelEn: "Transfer Ownership",
  },
  {
    permission: "workspace:settings",
    groupVi: "Workspace",
    groupEn: "Workspace",
    labelVi: "Đổi tên & cài đặt Workspace",
    labelEn: "Edit Workspace Settings",
  },
  {
    permission: "member:manage",
    groupVi: "Thành viên",
    groupEn: "Members",
    labelVi: "Mời, đổi vai trò & xóa thành viên",
    labelEn: "Invite, Change Role & Remove Members",
  },
  {
    permission: "audit:read",
    groupVi: "Bảo mật",
    groupEn: "Security",
    labelVi: "Xem Nhật ký Phân quyền (Audit Log)",
    labelEn: "View Security Audit Log",
  },
  {
    permission: "project:create",
    groupVi: "Dự án",
    groupEn: "Projects",
    labelVi: "Tạo & xóa Dự án",
    labelEn: "Create & Delete Projects",
  },
  {
    permission: "project:settings",
    groupVi: "Dự án",
    groupEn: "Projects",
    labelVi: "Cấu hình Workflow, Status & Issue Type",
    labelEn: "Configure Workflow, Statuses & Issue Types",
  },
  {
    permission: "sprint:manage",
    groupVi: "Sprint",
    groupEn: "Sprints",
    labelVi: "Tạo, bắt đầu, hoàn thành & xóa Sprint",
    labelEn: "Create, Start, Complete & Delete Sprints",
  },
  {
    permission: "task:edit",
    groupVi: "Công việc",
    groupEn: "Tasks",
    labelVi: "Tạo, sửa, kéo-thả Task, Subtask, Worklog & Comment",
    labelEn: "Create, Edit, Move Tasks, Subtasks, Worklogs & Comments",
  },
  {
    permission: "task:delete_any",
    groupVi: "Công việc",
    groupEn: "Tasks",
    labelVi: "Xóa hàng loạt (Bulk) & xóa mềm task bất kỳ",
    labelEn: "Bulk Delete & Trash Any Task",
  },
  {
    permission: "task:restore",
    groupVi: "Thùng rác",
    groupEn: "Trash",
    labelVi: "Khôi phục công việc từ Thùng rác",
    labelEn: "Restore Tasks from Trash",
  },
  {
    permission: "task:permanent_delete",
    groupVi: "Thùng rác",
    groupEn: "Trash",
    labelVi: "Xóa vĩnh viễn công việc khỏi DB",
    labelEn: "Permanently Delete Tasks",
  },
  {
    permission: "task:import_csv",
    groupVi: "Dữ liệu",
    groupEn: "Data",
    labelVi: "Nhập danh sách công việc từ CSV",
    labelEn: "Import Tasks from CSV",
  },
  {
    permission: "ai:mutate",
    groupVi: "Trợ lý AI",
    groupEn: "AI",
    labelVi: "Dùng AI tạo/cập nhật Task & Breakdown",
    labelEn: "Use AI to Create/Update Tasks & Breakdown",
  },
  {
    permission: "ai:read",
    groupVi: "Trợ lý AI",
    groupEn: "AI",
    labelVi: "Hỏi đáp AI Copilot & tóm tắt báo cáo",
    labelEn: "Read-only AI Copilot Q&A & Summaries",
  },
];

// Kiểm tra vai trò có sở hữu một quyền cụ thể hay không
export function hasPermission(
  role: Role | AppRole | null | undefined,
  permission: Permission
): boolean {
  if (!role) return false;
  const list = ROLE_PERMISSIONS[role as AppRole];
  return Array.isArray(list) ? list.includes(permission) : false;
}

// Kiểm tra actor có được phép thay đổi vai trò hoặc xóa target hay không
export function canManageTargetRole(
  actorRole: Role | AppRole | null | undefined,
  targetRole: Role | AppRole,
  nextRole?: Role | AppRole
): boolean {
  if (!actorRole || !hasPermission(actorRole, "member:manage")) return false;
  // Tuyệt đối không ai được hạ quyền hoặc xóa OWNER (chỉ có thể dùng Transfer Ownership)
  if (targetRole === "OWNER") return false;
  // Không ai được gán trực tiếp vai trò OWNER qua API mời/đổi vai trò thông thường
  if (nextRole === "OWNER") return false;
  // ADMIN không thể thao tác lên ADMIN khác ngang cấp? Cho phép OWNER quản tất cả, ADMIN quản MANAGER/MEMBER/VIEWER
  if (actorRole === "ADMIN" && targetRole === "ADMIN") return false;
  return true;
}

// Kiểm tra vai trò của người dùng trong một Workspace cụ thể
export async function getUserWorkspaceRole(
  userId: string,
  workspaceId: string
): Promise<Role | null> {
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      userId_workspaceId: { userId, workspaceId },
    },
    select: { role: true },
  });
  return membership?.role ?? null;
}

// Các hàm tiện ích tương thích ngược & ngắn gọn
export function canEditTasks(role: Role | AppRole | null | undefined): boolean {
  return hasPermission(role, "task:edit");
}

export function isWorkspaceAdmin(role: Role | AppRole | null | undefined): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function isWorkspaceOwner(role: Role | AppRole | null | undefined): boolean {
  return role === "OWNER";
}

export function canManageProject(role: Role | AppRole | null | undefined): boolean {
  return hasPermission(role, "project:settings");
}
