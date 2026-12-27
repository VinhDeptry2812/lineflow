import { describe, expect, it } from "vitest";
import {
  canEditTasks,
  canManageProject,
  canManageTargetRole,
  hasPermission,
  isWorkspaceAdmin,
  isWorkspaceOwner,
} from "../permissions";

describe("RBAC Pro — 5 vai trò & 16 quyền Capability-based", () => {
  it("OWNER có toàn quyền tuyệt đối kể cả xóa Workspace & chuyển Owner", () => {
    expect(isWorkspaceOwner("OWNER")).toBe(true);
    expect(isWorkspaceAdmin("OWNER")).toBe(true);
    expect(hasPermission("OWNER", "workspace:delete")).toBe(true);
    expect(hasPermission("OWNER", "workspace:transfer_ownership")).toBe(true);
    expect(hasPermission("OWNER", "audit:read")).toBe(true);
  });

  it("ADMIN không được xóa Workspace hay chuyển Owner nhưng quản lý được thành viên & dự án", () => {
    expect(isWorkspaceOwner("ADMIN")).toBe(false);
    expect(isWorkspaceAdmin("ADMIN")).toBe(true);
    expect(hasPermission("ADMIN", "workspace:delete")).toBe(false);
    expect(hasPermission("ADMIN", "workspace:transfer_ownership")).toBe(false);
    expect(hasPermission("ADMIN", "member:manage")).toBe(true);
    expect(hasPermission("ADMIN", "project:create")).toBe(true);
    expect(hasPermission("ADMIN", "audit:read")).toBe(true);
  });

  it("MANAGER quản lý được Workflow/Sprint/Bulk/Trash nhưng không quản lý thành viên hay xóa dự án", () => {
    expect(canManageProject("MANAGER")).toBe(true);
    expect(hasPermission("MANAGER", "project:settings")).toBe(true);
    expect(hasPermission("MANAGER", "sprint:manage")).toBe(true);
    expect(hasPermission("MANAGER", "task:delete_any")).toBe(true);
    expect(hasPermission("MANAGER", "task:restore")).toBe(true);
    expect(hasPermission("MANAGER", "member:manage")).toBe(false);
    expect(hasPermission("MANAGER", "project:delete")).toBe(false);
    expect(hasPermission("MANAGER", "task:permanent_delete")).toBe(false);
  });

  it("MEMBER chỉ thao tác công việc, không sửa Workflow Settings, Sprint hay Bulk Delete", () => {
    expect(canEditTasks("MEMBER")).toBe(true);
    expect(hasPermission("MEMBER", "task:create")).toBe(true);
    expect(hasPermission("MEMBER", "worklog:create")).toBe(true);
    expect(hasPermission("MEMBER", "project:settings")).toBe(false);
    expect(hasPermission("MEMBER", "sprint:manage")).toBe(false);
    expect(hasPermission("MEMBER", "task:delete_any")).toBe(false);
    expect(hasPermission("MEMBER", "task:import_csv")).toBe(false);
  });

  it("VIEWER chỉ đọc và hỏi đáp AI chỉ đọc", () => {
    expect(canEditTasks("VIEWER")).toBe(false);
    expect(hasPermission("VIEWER", "ai:read")).toBe(true);
    expect(hasPermission("VIEWER", "ai:mutate")).toBe(false);
    expect(hasPermission("VIEWER", "task:edit")).toBe(false);
  });

  it("canManageTargetRole bảo vệ tuyệt đối OWNER và chặn tự gán OWNER", () => {
    expect(canManageTargetRole("ADMIN", "OWNER", "MEMBER")).toBe(false);
    expect(canManageTargetRole("OWNER", "OWNER", "ADMIN")).toBe(false);
    expect(canManageTargetRole("OWNER", "MEMBER", "OWNER")).toBe(false);
    expect(canManageTargetRole("OWNER", "ADMIN", "MANAGER")).toBe(true);
    expect(canManageTargetRole("ADMIN", "ADMIN", "MEMBER")).toBe(false);
    expect(canManageTargetRole("ADMIN", "MEMBER", "MANAGER")).toBe(true);
    expect(canManageTargetRole("MANAGER", "MEMBER", "VIEWER")).toBe(false);
  });
});
