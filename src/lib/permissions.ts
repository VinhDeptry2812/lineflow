import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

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

// Kiểm tra quyền chỉnh sửa (ADMIN và MEMBER được phép sửa/kéo-thả task, VIEWER chỉ được xem)
export function canEditTasks(role: Role | null): boolean {
  return role === Role.ADMIN || role === Role.MEMBER;
}

// Kiểm tra quyền quản trị Workspace (chỉ ADMIN)
export function isWorkspaceAdmin(role: Role | null): boolean {
  return role === Role.ADMIN;
}
