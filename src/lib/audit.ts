import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type WorkspaceAuditAction =
  | "MEMBER_INVITED"
  | "ROLE_CHANGED"
  | "MEMBER_REMOVED"
  | "OWNERSHIP_TRANSFERRED"
  | "INVITE_LINK_CREATED"
  | "INVITE_LINK_REVOKED"
  | "WORKFLOW_UPDATED"
  | "SCHEMA_CUSTOMIZED"
  | "INTEGRATIONS_UPDATED";

// Ghi nhật ký kiểm toán bảo mật & phân quyền cho Workspace (an toàn, không làm lỗi luồng chính)
export async function recordWorkspaceAudit(params: {
  workspaceId: string;
  actorId: string;
  action: WorkspaceAuditAction;
  detail: string;
  metadata?: Prisma.InputJsonValue;
}) {
  try {
    await prisma.workspaceAuditLog.create({
      data: {
        workspaceId: params.workspaceId,
        actorId: params.actorId,
        action: params.action,
        detail: params.detail,
        metadata: params.metadata,
      },
    });
  } catch (error) {
    console.error("Không thể ghi WorkspaceAuditLog:", error);
  }
}
