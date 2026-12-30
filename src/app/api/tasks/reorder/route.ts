import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { formatZodError, reorderTasksSchema } from "@/lib/validators";
import { buildNotificationEvents } from "@/lib/notifications";
import { parseWorkflowConfig } from "@/lib/workflow";
import { parseProjectStatuses } from "@/lib/project-schema";
import {
  buildUnblockNotificationRows,
  computeStatusTransitionTimestamps,
  evaluateTaskDoneGuard,
} from "@/lib/services/task-mutation.service";
import { dispatchProjectIntegrationEvent } from "@/lib/integrations";

// Cập nhật hàng loạt thứ tự (position) và trạng thái khi kéo-thả trên Kanban (đồng bộ Workflow Guards & Cycle/Lead Time)
export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const parsed = reorderTasksSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { projectId, items } = parsed.data;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        name: true,
        workspaceId: true,
        workflowConfig: true,
        customStatuses: true,
        integrationsConfig: true,
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không được phép sắp xếp công việc" },
        { status: 403 }
      );
    }

    const workflowConfig = parseWorkflowConfig(project.workflowConfig);
    const projectStatuses = parseProjectStatuses(project.customStatuses);

    // Lấy trạng thái, liên kết chặn, subtasks và watchers trước khi kéo-thả để kiểm tra Workflow Guard & đồng bộ Analytics
    const beforeTasks = await prisma.task.findMany({
      where: {
        projectId,
        deletedAt: null,
        id: { in: items.map((i) => i.id) },
      },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        startedAt: true,
        assigneeId: true,
        creatorId: true,
        subtasks: { select: { completed: true } },
        watchers: { select: { userId: true } },
        incomingLinks: {
          include: {
            sourceTask: {
              select: {
                id: true,
                code: true,
                title: true,
                status: true,
                assigneeId: true,
              },
            },
          },
        },
        outgoingLinks: {
          include: {
            targetTask: {
              select: {
                id: true,
                code: true,
                title: true,
                status: true,
                assigneeId: true,
              },
            },
          },
        },
      },
    });
    const beforeMap = new Map(beforeTasks.map((t) => [t.id, t]));

    // Kiểm tra Workflow Transition Guard cho mọi task chuyển sang cột nhóm COMPLETED
    for (const item of items) {
      const prev = beforeMap.get(item.id);
      if (!prev || prev.status === item.status) continue;

      const guard = evaluateTaskDoneGuard({
        workflowConfig,
        projectStatuses,
        prevStatus: prev.status,
        nextStatus: item.status,
        incomingLinks: prev.incomingLinks,
        outgoingLinks: prev.outgoingLinks,
        subtasks: prev.subtasks,
      });

      if (!guard.allowed) {
        return NextResponse.json(
          {
            error: `Không thể chuyển ${prev.code} sang Hoàn thành: ${guard.reasons.join(" ")}`,
            guardBlocked: true,
            blockedTaskCode: prev.code,
            reasons: guard.reasons,
          },
          { status: 409 }
        );
      }
    }

    const actorId = session.user.id;
    const actorName = session.user.name ?? "Thành viên";
    const now = new Date();

    const activityLogs: Array<{
      action: string;
      detail: string;
      taskId: string;
      actorId: string;
    }> = [];

    const notificationsToCreate: Array<{
      type: NotificationType;
      title: string;
      message: string;
      userId: string;
      taskId: string;
      actorId: string;
    }> = [];

    await prisma.$transaction(async (tx) => {
      for (const item of items) {
        const prev = beforeMap.get(item.id);
        if (!prev) continue;

        const timestamps = computeStatusTransitionTimestamps({
          prevStatus: prev.status,
          nextStatus: item.status,
          prevStartedAt: prev.startedAt,
          projectStatuses,
          now,
        });

        await tx.task.updateMany({
          where: { id: item.id, projectId, deletedAt: null },
          data: {
            status: item.status,
            position: item.position,
            ...(timestamps.startedAt !== undefined
              ? { startedAt: timestamps.startedAt }
              : {}),
            ...(timestamps.completedAt !== undefined
              ? { completedAt: timestamps.completedAt }
              : {}),
          },
        });

        if (prev.status !== item.status) {
          activityLogs.push({
            action: "UPDATED",
            detail: `Kéo chuyển trạng thái từ ${prev.status} sang ${item.status}`,
            taskId: prev.id,
            actorId,
          });

          const watcherIds = prev.watchers.map((w) => w.userId);
          const events = buildNotificationEvents({
            type: "TASK_STATUS_CHANGED",
            actorId,
            recipientIds: [prev.assigneeId, prev.creatorId, ...watcherIds],
            title: `${prev.code} đã đổi trạng thái`,
            message: `${actorName} kéo "${prev.title}" từ ${prev.status} sang ${item.status}.`,
            taskId: prev.id,
          });
          for (const ev of events) {
            notificationsToCreate.push({
              type: NotificationType.TASK_STATUS_CHANGED,
              title: ev.title,
              message: ev.message,
              userId: ev.userId,
              taskId: prev.id,
              actorId,
            });
          }

          // Luật Automation: thông báo cho người phụ trách các task vừa được gỡ chặn
          if (timestamps.targetIsCompleted && !timestamps.existingIsCompleted) {
            notificationsToCreate.push(
              ...buildUnblockNotificationRows({
                actorId,
                completedTask: {
                  id: prev.id,
                  code: prev.code,
                  title: prev.title,
                },
                outgoingLinks: prev.outgoingLinks,
                incomingLinks: prev.incomingLinks,
                projectStatuses,
                workflowConfig,
              })
            );
          }
        }
      }

      if (activityLogs.length > 0) {
        await tx.activityLog.createMany({ data: activityLogs });
      }
      if (notificationsToCreate.length > 0) {
        await tx.notification.createMany({ data: notificationsToCreate });
      }
    });

    // Gửi sự kiện đổi trạng thái ra Discord / Telegram cho các thẻ vừa đổi cột
    if (project.integrationsConfig) {
      for (const item of items) {
        const prev = beforeMap.get(item.id);
        if (!prev || prev.status === item.status) continue;
        void dispatchProjectIntegrationEvent(project.integrationsConfig, {
          type: "taskStatusChanged",
          projectName: project.name,
          actorName: actorName,
          taskCode: prev.code,
          taskTitle: prev.title,
          fromStatus: prev.status,
          toStatus: item.status,
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi sắp xếp thứ tự task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
