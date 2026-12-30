import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  buildServerTimingHeader,
  getOrCreateRequestId,
  logEvent,
} from "@/lib/logger";
import {
  isCompletedStatus,
  isStartedStatus,
  parseProjectStatuses,
} from "@/lib/project-schema";
import { parseWorkflowConfig } from "@/lib/workflow";
import { resolveProjectStatusId } from "@/lib/ai-copilot-tools";
import {
  allocateAtomicTaskCodes,
  buildUnblockNotificationRows,
  computeStatusTransitionTimestamps,
  evaluateTaskDoneGuard,
} from "@/lib/services/task-mutation.service";

// Lược đồ kiểm tra dữ liệu đầu vào cho các hành động ghi đã được người dùng xác nhận (hỗ trợ Custom Status)
const executeActionSchema = z.discriminatedUnion("action", [
  z.object({
    projectId: z.string().min(1),
    action: z.literal("createTask"),
    payload: z.object({
      title: z.string().min(2).max(200),
      description: z.string().max(4000).optional(),
      priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
      status: z.string().trim().min(1).max(32).default("TODO"),
      storyPoints: z.number().int().min(1).max(21).optional(),
      labels: z.array(z.string().max(40)).max(6).optional(),
      assigneeId: z.string().optional(),
    }),
  }),
  z.object({
    projectId: z.string().min(1),
    action: z.literal("updateTaskStatus"),
    payload: z.object({
      taskCode: z.string().min(2).max(32),
      status: z.string().trim().min(1).max(32),
    }),
  }),
  z.object({
    projectId: z.string().min(1),
    action: z.literal("assignTask"),
    payload: z.object({
      taskCode: z.string().min(2).max(32),
      assigneeId: z.string().nullable(),
    }),
  }),
]);

// Endpoint thực thi hành động AI Copilot sau khi người dùng bấm "Xác nhận" (Human-in-the-loop)
export async function POST(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    const rate = checkRateLimit(`ai:copilot:exec:${userId}`, 40, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const rawBody = await request.json();
    const parsed = executeActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Dữ liệu hành động không hợp lệ",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const project = await prisma.project.findUnique({
      where: { id: data.projectId },
      select: {
        id: true,
        key: true,
        workspaceId: true,
        customStatuses: true,
        workflowConfig: true,
      },
    });

    if (!project) {
      return NextResponse.json(
        { error: "Không tìm thấy dự án" },
        { status: 404 }
      );
    }

    // Kiểm tra quyền RBAC chặt chẽ (chặn VIEWER)
    const role = await getUserWorkspaceRole(userId, project.workspaceId);
    if (!role || !canEditTasks(role)) {
      return NextResponse.json(
        {
          error:
            "Vai trò Viewer chỉ có quyền xem, không thể thực thi thay đổi dữ liệu.",
        },
        { status: 403 }
      );
    }

    const projectStatuses = parseProjectStatuses(project.customStatuses);
    const workflowConfig = parseWorkflowConfig(project.workflowConfig);
    const dbStart = performance.now();

    if (data.action === "createTask") {
      const resolvedStatus = resolveProjectStatusId(
        data.payload.status,
        projectStatuses
      );
      if (!resolvedStatus) {
        return NextResponse.json(
          { error: `Trạng thái "${data.payload.status}" không tồn tại trong cấu hình dự án.` },
          { status: 400 }
        );
      }

      // Nếu có assigneeId, xác minh người đó thuộc cùng Workspace
      let validAssigneeId: string | null = null;
      if (data.payload.assigneeId) {
        const member = await prisma.workspaceMember.findUnique({
          where: {
            userId_workspaceId: {
              userId: data.payload.assigneeId,
              workspaceId: project.workspaceId,
            },
          },
        });
        if (member) validAssigneeId = data.payload.assigneeId;
      }

      const now = new Date();
      const isDone = isCompletedStatus(resolvedStatus, projectStatuses);
      const isStarted = isStartedStatus(resolvedStatus, projectStatuses);

      const created = await prisma.$transaction(async (tx) => {
        const { codes } = await allocateAtomicTaskCodes(tx, project.id, 1);
        const code = codes[0];
        const task = await tx.task.create({
          data: {
            code,
            title: data.payload.title.trim(),
            description: data.payload.description?.trim() || null,
            priority: data.payload.priority,
            status: resolvedStatus,
            storyPoints: data.payload.storyPoints ?? null,
            labels: data.payload.labels ?? [],
            startedAt: isStarted || isDone ? now : null,
            completedAt: isDone ? now : null,
            projectId: project.id,
            creatorId: userId,
            assigneeId: validAssigneeId,
          },
          select: {
            id: true,
            code: true,
            title: true,
            status: true,
            priority: true,
            assignee: { select: { id: true, name: true } },
          },
        });

        await tx.activityLog.create({
          data: {
            action: "TASK_CREATED",
            detail: `AI Copilot đã tạo công việc ${code}: "${task.title}"`,
            taskId: task.id,
            actorId: userId,
          },
        });

        return task;
      });

      const dbDur = performance.now() - dbStart;
      logEvent("info", {
        event: "ai_copilot_action_executed",
        requestId,
        route: "/api/ai/copilot/execute",
        action: "createTask",
        statusClass: "2xx",
        durationMs: Math.round(performance.now() - startedAt),
      });

      return NextResponse.json(
        {
          ok: true,
          action: "createTask",
          message: `Đã tạo công việc ${created.code}: ${created.title}`,
          task: created,
        },
        {
          headers: {
            "x-request-id": requestId,
            "Server-Timing": buildServerTimingHeader([
              { name: "db", durMs: dbDur },
              { name: "total", durMs: performance.now() - startedAt },
            ]),
          },
        }
      );
    }

    if (data.action === "updateTaskStatus") {
      const resolvedStatus = resolveProjectStatusId(
        data.payload.status,
        projectStatuses
      );
      if (!resolvedStatus) {
        return NextResponse.json(
          { error: `Trạng thái "${data.payload.status}" không tồn tại trong cấu hình dự án.` },
          { status: 400 }
        );
      }

      const normalizedCode = data.payload.taskCode.trim().toUpperCase();
      const target = await prisma.task.findFirst({
        where: { projectId: project.id, code: normalizedCode, deletedAt: null },
        select: {
          id: true,
          code: true,
          title: true,
          status: true,
          startedAt: true,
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

      if (!target) {
        return NextResponse.json(
          {
            error: `Không tìm thấy công việc đang hoạt động có mã ${normalizedCode} trong dự án này.`,
          },
          { status: 404 }
        );
      }

      const guard = evaluateTaskDoneGuard({
        workflowConfig,
        projectStatuses,
        prevStatus: target.status,
        nextStatus: resolvedStatus,
        incomingLinks: target.incomingLinks,
        outgoingLinks: target.outgoingLinks,
        subtasks: target.subtasks,
      });
      if (!guard.allowed) {
        return NextResponse.json(
          {
            error: `Không thể chuyển ${target.code} sang Hoàn thành: ${guard.reasons.join(" ")}`,
            guardBlocked: true,
            reasons: guard.reasons,
          },
          { status: 409 }
        );
      }

      const timestamps = computeStatusTransitionTimestamps({
        prevStatus: target.status,
        nextStatus: resolvedStatus,
        prevStartedAt: target.startedAt,
        projectStatuses,
      });

      const updated = await prisma.task.update({
        where: { id: target.id },
        data: {
          status: resolvedStatus,
          startedAt: timestamps.startedAt,
          completedAt: timestamps.completedAt,
        },
        select: {
          id: true,
          code: true,
          title: true,
          status: true,
          priority: true,
          assignee: { select: { id: true, name: true } },
        },
      });

      await prisma.activityLog.create({
        data: {
          action: "STATUS_CHANGED",
          detail: `AI Copilot chuyển trạng thái ${updated.code} từ ${target.status} sang ${updated.status}`,
          taskId: updated.id,
          actorId: userId,
        },
      });

      if (timestamps.targetIsCompleted && !timestamps.existingIsCompleted) {
        const unblockRows = buildUnblockNotificationRows({
          actorId: userId,
          completedTask: {
            id: updated.id,
            code: updated.code,
            title: updated.title,
          },
          outgoingLinks: target.outgoingLinks,
          incomingLinks: target.incomingLinks,
          projectStatuses,
          workflowConfig,
        });
        if (unblockRows.length > 0) {
          await prisma.notification.createMany({ data: unblockRows });
        }
      }

      const dbDur = performance.now() - dbStart;
      return NextResponse.json(
        {
          ok: true,
          action: "updateTaskStatus",
          message: `Đã chuyển ${updated.code} sang trạng thái ${updated.status}`,
          task: updated,
        },
        {
          headers: {
            "x-request-id": requestId,
            "Server-Timing": buildServerTimingHeader([
              { name: "db", durMs: dbDur },
              { name: "total", durMs: performance.now() - startedAt },
            ]),
          },
        }
      );
    }

    // Hành động assignTask
    const normalizedCode = data.payload.taskCode.trim().toUpperCase();
    const target = await prisma.task.findFirst({
      where: { projectId: project.id, code: normalizedCode, deletedAt: null },
      select: { id: true, code: true, title: true },
    });

    if (!target) {
      return NextResponse.json(
        {
          error: `Không tìm thấy công việc đang hoạt động có mã ${normalizedCode} trong dự án này.`,
        },
        { status: 404 }
      );
    }

    let validAssigneeId: string | null = null;
    if (data.payload.assigneeId) {
      const member = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: data.payload.assigneeId,
            workspaceId: project.workspaceId,
          },
        },
      });
      if (!member) {
        return NextResponse.json(
          { error: "Người được gán không phải là thành viên của Workspace này." },
          { status: 400 }
        );
      }
      validAssigneeId = data.payload.assigneeId;
    }

    const updated = await prisma.task.update({
      where: { id: target.id },
      data: { assigneeId: validAssigneeId },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        priority: true,
        assignee: { select: { id: true, name: true } },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "ASSIGNEE_CHANGED",
        detail: `AI Copilot gán ${updated.code} cho ${updated.assignee?.name ?? "Chưa giao"}`,
        taskId: updated.id,
        actorId: userId,
      },
    });

    const dbDur = performance.now() - dbStart;
    return NextResponse.json(
      {
        ok: true,
        action: "assignTask",
        message: `Đã gán ${updated.code} cho ${updated.assignee?.name ?? "Chưa giao"}`,
        task: updated,
      },
      {
        headers: {
          "x-request-id": requestId,
          "Server-Timing": buildServerTimingHeader([
            { name: "db", durMs: dbDur },
            { name: "total", durMs: performance.now() - startedAt },
          ]),
        },
      }
    );
  } catch (error) {
    logEvent("error", {
      event: "ai_copilot_execute_failed",
      requestId,
      route: "/api/ai/copilot/execute",
      statusClass: "5xx",
      durationMs: Math.round(performance.now() - startedAt),
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Không thể thực thi hành động lúc này" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
