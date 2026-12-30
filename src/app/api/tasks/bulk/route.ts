import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { bulkTaskActionSchema, formatZodError } from "@/lib/validators";
import { parseWorkflowConfig } from "@/lib/workflow";
import { parseProjectStatuses } from "@/lib/project-schema";
import {
  buildUnblockNotificationRows,
  computeStatusTransitionTimestamps,
  evaluateTaskDoneGuard,
} from "@/lib/services/task-mutation.service";

// Thao tác hàng loạt (cập nhật trạng thái / ưu tiên / sprint hoặc xóa mềm vào Thùng rác) trong 1 transaction an toàn
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const parsed = bulkTaskActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { taskIds, action, status, priority, sprintId } = parsed.data;
    const uniqueTaskIds = Array.from(new Set(taskIds));

    // Chỉ thao tác trên các công việc đang tồn tại và chưa nằm trong Thùng rác
    const targetTasks = await prisma.task.findMany({
      where: { id: { in: uniqueTaskIds }, deletedAt: null },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        startedAt: true,
        projectId: true,
        project: {
          select: {
            workspaceId: true,
            workflowConfig: true,
            customStatuses: true,
          },
        },
        subtasks: { select: { completed: true } },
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

    if (targetTasks.length !== uniqueTaskIds.length) {
      return NextResponse.json(
        { error: "Một số công việc không tồn tại hoặc đã nằm trong Thùng rác" },
        { status: 404 }
      );
    }

    // Xác minh quyền trên MỌI workspace liên quan (MANAGER+ mới được xóa mềm hàng loạt)
    const workspaceIds = Array.from(
      new Set(targetTasks.map((t) => t.project.workspaceId))
    );
    for (const wsId of workspaceIds) {
      const role = await getUserWorkspaceRole(session.user.id, wsId);
      const requiredPerm = action === "delete" ? "task:delete_any" : "task:edit";
      if (!hasPermission(role, requiredPerm)) {
        return NextResponse.json(
          {
            error:
              action === "delete"
                ? "Chỉ Quản lý dự án (MANAGER) trở lên mới được xóa hàng loạt công việc"
                : "Bạn không có quyền thao tác hàng loạt trên công việc thuộc Workspace này",
          },
          { status: 403 }
        );
      }
    }

    // Nếu gán vào Sprint cụ thể, xác minh Sprint thuộc đúng dự án của tất cả các task đã chọn
    if (action === "update" && sprintId) {
      const projectIds = Array.from(new Set(targetTasks.map((t) => t.projectId)));
      if (projectIds.length !== 1) {
        return NextResponse.json(
          {
            error:
              "Chỉ có thể gán Sprint hàng loạt cho các công việc trong cùng một dự án",
          },
          { status: 400 }
        );
      }
      const sprint = await prisma.sprint.findFirst({
        where: { id: sprintId, projectId: projectIds[0] },
        select: { id: true },
      });
      if (!sprint) {
        return NextResponse.json(
          { error: "Sprint không thuộc dự án hiện tại" },
          { status: 400 }
        );
      }
    }

    const actorId = session.user.id;

    // Xóa hàng loạt thực hiện XÓA MỀM (đưa vào Thùng rác 30 ngày) để bảo toàn dữ liệu và đúng RBAC
    if (action === "delete") {
      const now = new Date();
      const trashed = await prisma.$transaction(async (tx) => {
        const res = await tx.task.updateMany({
          where: { id: { in: uniqueTaskIds }, deletedAt: null },
          data: { deletedAt: now },
        });

        await tx.activityLog.createMany({
          data: uniqueTaskIds.map((taskId) => ({
            action: "TRASHED",
            detail: "Đã chuyển công việc vào Thùng rác (thao tác hàng loạt)",
            taskId,
            actorId,
          })),
        });

        return res;
      });

      return NextResponse.json({
        success: true,
        softDeleted: true,
        affectedCount: trashed.count,
      });
    }

    // Nếu bulk đổi trạng thái: kiểm tra Workflow Transition Guards cho từng task
    if (status !== undefined) {
      const blockedList: Array<{ code: string; reasons: string[] }> = [];
      for (const task of targetTasks) {
        const workflowConfig = parseWorkflowConfig(task.project.workflowConfig);
        const projectStatuses = parseProjectStatuses(task.project.customStatuses);
        const guard = evaluateTaskDoneGuard({
          workflowConfig,
          projectStatuses,
          prevStatus: task.status,
          nextStatus: status,
          incomingLinks: task.incomingLinks,
          outgoingLinks: task.outgoingLinks,
          subtasks: task.subtasks,
        });
        if (!guard.allowed) {
          blockedList.push({ code: task.code, reasons: guard.reasons });
        }
      }

      if (blockedList.length > 0) {
        const summary = blockedList
          .slice(0, 3)
          .map((b) => `${b.code}: ${b.reasons.join(" ")}`)
          .join(" | ");
        return NextResponse.json(
          {
            error: `Không thể chuyển sang Hoàn thành (${blockedList.length} việc bị chặn): ${summary}`,
            guardBlocked: true,
            blockedTasks: blockedList,
          },
          { status: 409 }
        );
      }
    }

    const changeParts: string[] = [];
    if (status !== undefined) changeParts.push(`trạng thái -> ${status}`);
    if (priority !== undefined) changeParts.push(`ưu tiên -> ${priority}`);
    if (sprintId !== undefined) {
      changeParts.push(sprintId ? "gán vào Sprint" : "đưa về Backlog");
    }
    const detailText = `Cập nhật hàng loạt: ${changeParts.join(", ")}`;
    const now = new Date();

    const unblockNotifications: ReturnType<typeof buildUnblockNotificationRows> = [];

    const affectedCount = await prisma.$transaction(async (tx) => {
      if (status !== undefined) {
        // Cập nhật từng task để tính đúng dấu mốc startedAt / completedAt theo từng trạng thái cũ
        for (const task of targetTasks) {
          const workflowConfig = parseWorkflowConfig(task.project.workflowConfig);
          const projectStatuses = parseProjectStatuses(task.project.customStatuses);
          const timestamps = computeStatusTransitionTimestamps({
            prevStatus: task.status,
            nextStatus: status,
            prevStartedAt: task.startedAt,
            projectStatuses,
            now,
          });

          await tx.task.update({
            where: { id: task.id },
            data: {
              status,
              ...(priority !== undefined ? { priority } : {}),
              ...(sprintId !== undefined ? { sprintId } : {}),
              startedAt: timestamps.startedAt,
              completedAt: timestamps.completedAt,
            },
          });

          if (timestamps.targetIsCompleted && !timestamps.existingIsCompleted) {
            unblockNotifications.push(
              ...buildUnblockNotificationRows({
                actorId,
                completedTask: { id: task.id, code: task.code, title: task.title },
                outgoingLinks: task.outgoingLinks,
                incomingLinks: task.incomingLinks,
                projectStatuses,
                workflowConfig,
              })
            );
          }
        }
      } else {
        await tx.task.updateMany({
          where: { id: { in: uniqueTaskIds }, deletedAt: null },
          data: {
            ...(priority !== undefined ? { priority } : {}),
            ...(sprintId !== undefined ? { sprintId } : {}),
          },
        });
      }

      await tx.activityLog.createMany({
        data: uniqueTaskIds.map((taskId) => ({
          action: "BULK_UPDATED",
          detail: detailText,
          taskId,
          actorId,
        })),
      });

      if (unblockNotifications.length > 0) {
        await tx.notification.createMany({ data: unblockNotifications });
      }

      return uniqueTaskIds.length;
    });

    return NextResponse.json({
      success: true,
      affectedCount,
    });
  } catch (error) {
    console.error("Lỗi thao tác hàng loạt công việc:", error);
    return NextResponse.json(
      { error: "Không thể thực hiện thao tác hàng loạt" },
      { status: 500 }
    );
  }
}
