import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { parseWorkflowConfig } from "@/lib/workflow";
import {
  isCompletedStatus,
  parseProjectIssueTypes,
  parseProjectStatuses,
} from "@/lib/project-schema";
import { recordWorkspaceAudit } from "@/lib/audit";
import {
  maskIntegrationsConfig,
  mergeIntegrationsConfig,
} from "@/lib/integrations";

// Cập nhật thông tin Dự án, Workflow Config, Custom Statuses & Custom Issue Types (MANAGER / ADMIN / OWNER)
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        workspaceId: true,
        customStatuses: true,
        customIssueTypes: true,
        integrationsConfig: true,
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!hasPermission(role, "project:settings")) {
      return NextResponse.json(
        { error: "Chỉ Quản lý dự án (MANAGER) trở lên mới có quyền thay đổi cài đặt dự án" },
        { status: 403 }
      );
    }

    const {
      name,
      key,
      description,
      workflowConfig,
      customStatuses,
      customIssueTypes,
      statusMigrations,
      typeMigrations,
      integrationsConfig,
    } = (await request.json()) as {
      name?: string;
      key?: string;
      description?: string | null;
      workflowConfig?: Record<string, unknown>;
      customStatuses?: unknown[];
      customIssueTypes?: unknown[];
      statusMigrations?: Record<string, string>;
      typeMigrations?: Record<string, string>;
      integrationsConfig?: {
        discord?: { enabled?: boolean; webhookUrl?: string; clearSecret?: boolean };
        telegram?: {
          enabled?: boolean;
          botToken?: string;
          chatId?: string;
          clearSecret?: boolean;
        };
        events?: {
          taskCreated?: boolean;
          taskStatusChanged?: boolean;
          sprintCompleted?: boolean;
        };
      };
    };

    let nextIntegrationsConfig: object | undefined = undefined;
    if (integrationsConfig !== undefined) {
      const merged = mergeIntegrationsConfig(
        project.integrationsConfig,
        integrationsConfig
      );
      if (!merged.ok) {
        return NextResponse.json({ error: merged.error }, { status: 400 });
      }
      nextIntegrationsConfig = merged.config as unknown as object;
    }

    const normalizedWorkflow =
      workflowConfig !== undefined ? parseWorkflowConfig(workflowConfig) : undefined;
    const nextStatuses =
      customStatuses !== undefined ? parseProjectStatuses(customStatuses) : undefined;
    const nextIssueTypes =
      customIssueTypes !== undefined ? parseProjectIssueTypes(customIssueTypes) : undefined;

    // Kiểm tra các Status bị xóa có đang được task sử dụng không
    if (nextStatuses) {
      const nextStatusIds = new Set(nextStatuses.map((s) => s.id));
      const usedStatuses = await prisma.task.groupBy({
        by: ["status"],
        where: { projectId: id, deletedAt: null },
        _count: { _all: true },
      });

      const missingMigrations: Array<{ status: string; count: number }> = [];
      for (const row of usedStatuses) {
        if (!nextStatusIds.has(row.status)) {
          const target = statusMigrations?.[row.status];
          if (!target || !nextStatusIds.has(target)) {
            missingMigrations.push({ status: row.status, count: row._count._all });
          }
        }
      }

      if (missingMigrations.length > 0) {
        return NextResponse.json(
          {
            error: "Một số trạng thái đang có công việc sử dụng. Vui lòng chọn trạng thái đích để chuyển trước khi xóa.",
            missingStatusMigrations: missingMigrations,
          },
          { status: 409 }
        );
      }
    }

    // Kiểm tra các Issue Type bị xóa có đang được task sử dụng không
    if (nextIssueTypes) {
      const nextTypeIds = new Set(nextIssueTypes.map((t) => t.id));
      const usedTypes = await prisma.task.groupBy({
        by: ["type"],
        where: { projectId: id, deletedAt: null },
        _count: { _all: true },
      });

      const missingMigrations: Array<{ type: string; count: number }> = [];
      for (const row of usedTypes) {
        if (!nextTypeIds.has(row.type)) {
          const target = typeMigrations?.[row.type];
          if (!target || !nextTypeIds.has(target)) {
            missingMigrations.push({ type: row.type, count: row._count._all });
          }
        }
      }

      if (missingMigrations.length > 0) {
        return NextResponse.json(
          {
            error: "Một số loại công việc đang được sử dụng. Vui lòng chọn loại đích để chuyển trước khi xóa.",
            missingTypeMigrations: missingMigrations,
          },
          { status: 409 }
        );
      }
    }

    // Thực thi migration dữ liệu & cập nhật cấu hình dự án nguyên tử trong 1 transaction
    const updated = await prisma.$transaction(async (tx) => {
      if (nextStatuses && statusMigrations) {
        const nextStatusIds = new Set(nextStatuses.map((s) => s.id));
        for (const [fromStatus, toStatus] of Object.entries(statusMigrations)) {
          if (!nextStatusIds.has(toStatus)) continue;
          const isToCompleted = isCompletedStatus(toStatus, nextStatuses);
          await tx.task.updateMany({
            where: { projectId: id, status: fromStatus },
            data: {
              status: toStatus,
              completedAt: isToCompleted ? new Date() : null,
            },
          });
        }
      }

      if (nextIssueTypes && typeMigrations) {
        const nextTypeIds = new Set(nextIssueTypes.map((t) => t.id));
        for (const [fromType, toType] of Object.entries(typeMigrations)) {
          if (!nextTypeIds.has(toType)) continue;
          await tx.task.updateMany({
            where: { projectId: id, type: fromType },
            data: { type: toType },
          });
        }
      }

      return tx.project.update({
        where: { id },
        data: {
          name: name?.trim() ? name.trim() : undefined,
          key: key?.trim() ? key.trim().toUpperCase().slice(0, 5) : undefined,
          description: description !== undefined ? description?.trim() || null : undefined,
          workflowConfig: normalizedWorkflow ? (normalizedWorkflow as object) : undefined,
          customStatuses: nextStatuses ? (nextStatuses as unknown as object) : undefined,
          customIssueTypes: nextIssueTypes ? (nextIssueTypes as unknown as object) : undefined,
          integrationsConfig: nextIntegrationsConfig,
        },
      });
    });

    if (nextIntegrationsConfig) {
      await recordWorkspaceAudit({
        workspaceId: project.workspaceId,
        actorId: session.user.id,
        action: "INTEGRATIONS_UPDATED",
        detail: `Đã cập nhật cấu hình tích hợp Discord / Telegram cho dự án "${updated.name}"`,
      });
    }

    if (normalizedWorkflow) {
      await recordWorkspaceAudit({
        workspaceId: project.workspaceId,
        actorId: session.user.id,
        action: "WORKFLOW_UPDATED",
        detail: `Đã cập nhật quy tắc Workflow / WIP / Automation cho dự án "${updated.name}"`,
      });
    }
    if (nextStatuses || nextIssueTypes) {
      await recordWorkspaceAudit({
        workspaceId: project.workspaceId,
        actorId: session.user.id,
        action: "SCHEMA_CUSTOMIZED",
        detail: `Đã tùy biến ${nextStatuses ? `${nextStatuses.length} cột trạng thái` : ""}${nextStatuses && nextIssueTypes ? " & " : ""}${nextIssueTypes ? `${nextIssueTypes.length} loại công việc` : ""} cho dự án "${updated.name}"`,
      });
    }

    const { integrationsConfig: rawInt, ...safeProject } = updated;
    return NextResponse.json({
      project: {
        ...safeProject,
        integrationsSummary: maskIntegrationsConfig(rawInt),
      },
    });
  } catch (error) {
    console.error("Lỗi cập nhật dự án:", error);
    return NextResponse.json({ error: "Không thể cập nhật dự án" }, { status: 500 });
  }
}

// Xóa Dự án (chỉ OWNER hoặc ADMIN)
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      select: { id: true, workspaceId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!hasPermission(role, "project:delete")) {
      return NextResponse.json(
        { error: "Chỉ Chủ sở hữu hoặc Quản trị viên mới có quyền xóa dự án" },
        { status: 403 }
      );
    }

    await prisma.project.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa dự án:", error);
    return NextResponse.json({ error: "Không thể xóa dự án" }, { status: 500 });
  }
}
