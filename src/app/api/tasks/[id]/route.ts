import { NextResponse } from "next/server";
import { NotificationType, TaskPriority } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { buildNotificationEvents } from "@/lib/notifications";
import { evaluateDoneTransitionGuards, parseWorkflowConfig } from "@/lib/workflow";
import {
  isCompletedStatus,
  isStartedStatus,
  parseProjectStatuses,
} from "@/lib/project-schema";

// Lấy chi tiết một công việc (kèm subtasks, bình luận, tệp đính kèm, liên kết và lịch sử)
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await context.params;
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        project: { select: { workspaceId: true, name: true, key: true } },
        assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
        creator: { select: { id: true, name: true, avatarUrl: true } },
        epic: { select: { id: true, code: true, title: true } },
        sprint: { select: { id: true, name: true, status: true } },
        epicChildren: {
          select: { id: true, code: true, title: true, status: true, type: true, storyPoints: true },
          orderBy: { createdAt: "asc" },
        },
        subtasks: {
          include: {
            assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "asc" },
        },
        watchers: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "asc" },
        },
        attachments: {
          include: {
            uploader: { select: { id: true, name: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        outgoingLinks: {
          include: {
            targetTask: {
              select: { id: true, code: true, title: true, status: true, type: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        incomingLinks: {
          include: {
            sourceTask: {
              select: { id: true, code: true, title: true, status: true, type: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        comments: {
          include: {
            author: { select: { id: true, name: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "asc" },
        },
        activities: {
          include: {
            actor: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!role) {
      return NextResponse.json({ error: "Không có quyền xem công việc này" }, { status: 403 });
    }

    return NextResponse.json({ task });
  } catch (error) {
    console.error("Lỗi tải chi tiết task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Cập nhật thông tin hoặc kéo-thả trạng thái/vị trí công việc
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
    const existing = await prisma.task.findUnique({
      where: { id },
      include: {
        project: { select: { workspaceId: true, workflowConfig: true, customStatuses: true } },
        subtasks: { select: { id: true, completed: true } },
        watchers: { select: { userId: true } },
        incomingLinks: {
          include: {
            sourceTask: {
              select: { id: true, code: true, title: true, status: true, assigneeId: true },
            },
          },
        },
        outgoingLinks: {
          include: {
            targetTask: {
              select: { id: true, code: true, title: true, status: true, assigneeId: true },
            },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, existing.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không được phép chỉnh sửa công việc" },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      title?: string;
      description?: string | null;
      type?: string;
      status?: string;
      priority?: TaskPriority;
      storyPoints?: number | null;
      sprintId?: string | null;
      epicId?: string | null;
      position?: number;
      assigneeId?: string | null;
      labels?: string[];
      startDate?: string | null;
      dueDate?: string | null;
      estimatedHours?: number | null;
      forceOverride?: boolean;
    };

    const workflowConfig = parseWorkflowConfig(existing.project.workflowConfig);
    const projectStatuses = parseProjectStatuses(existing.project.customStatuses);

    // Xác định danh sách task đang chặn công việc hiện tại (chưa hoàn thành)
    const openBlockerCodes = Array.from(
      new Set([
        ...existing.incomingLinks
          .filter(
            (l) =>
              l.type === "BLOCKS" && !isCompletedStatus(l.sourceTask.status, projectStatuses)
          )
          .map((l) => l.sourceTask.code),
        ...existing.outgoingLinks
          .filter(
            (l) =>
              l.type === "IS_BLOCKED_BY" &&
              !isCompletedStatus(l.targetTask.status, projectStatuses)
          )
          .map((l) => l.targetTask.code),
      ])
    );

    // Luật Automation: tự động chuyển nhóm UNSTARTED -> cột STARTED đầu tiên khi gán người phụ trách mới
    let effectiveStatus = body.status;
    let autoMovedToInProgress = false;
    const firstStartedStatus = projectStatuses.find((s) => s.category === "STARTED")?.id;
    const existingIsUnstarted =
      projectStatuses.find((s) => s.id === existing.status)?.category === "UNSTARTED";
    if (
      !effectiveStatus &&
      workflowConfig.autoInProgressOnAssign &&
      body.assigneeId &&
      !existing.assigneeId &&
      existingIsUnstarted &&
      firstStartedStatus
    ) {
      effectiveStatus = firstStartedStatus;
      autoMovedToInProgress = true;
    }

    const targetIsCompleted = effectiveStatus
      ? isCompletedStatus(effectiveStatus, projectStatuses)
      : false;
    const existingIsCompleted = isCompletedStatus(existing.status, projectStatuses);

    // Kiểm tra Workflow Transition Guard khi chuyển sang cột nhóm Hoàn thành (COMPLETED)
    if (targetIsCompleted && !existingIsCompleted && !body.forceOverride) {
      const openSubtasksCount = existing.subtasks.filter((s) => !s.completed).length;
      const guard = evaluateDoneTransitionGuards({
        config: workflowConfig,
        openBlockerCodes,
        openSubtasksCount,
      });
      if (!guard.allowed) {
        return NextResponse.json(
          {
            error: `Không thể chuyển sang Hoàn thành: ${guard.reasons.join(" ")}`,
            guardBlocked: true,
            reasons: guard.reasons,
          },
          { status: 409 }
        );
      }
    }

    // Chống IDOR chéo Workspace / Project khi gán Sprint, Epic hoặc Người phụ trách
    if (body.sprintId) {
      const targetSprint = await prisma.sprint.findFirst({
        where: { id: body.sprintId, projectId: existing.projectId },
        select: { id: true },
      });
      if (!targetSprint) {
        return NextResponse.json(
          { error: "Sprint không thuộc dự án hiện tại" },
          { status: 400 }
        );
      }
    }

    if (body.epicId) {
      if (body.epicId === existing.id) {
        return NextResponse.json(
          { error: "Không thể tự gán công việc làm Epic của chính nó" },
          { status: 400 }
        );
      }
      const targetEpic = await prisma.task.findFirst({
        where: { id: body.epicId, projectId: existing.projectId },
        select: { id: true },
      });
      if (!targetEpic) {
        return NextResponse.json(
          { error: "Epic không thuộc dự án hiện tại" },
          { status: 400 }
        );
      }
    }

    if (body.assigneeId) {
      const targetMember = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: body.assigneeId,
            workspaceId: existing.project.workspaceId,
          },
        },
        select: { id: true },
      });
      if (!targetMember) {
        return NextResponse.json(
          { error: "Người được giao không thuộc Workspace hiện tại" },
          { status: 400 }
        );
      }
    }

    const activityDetails: string[] = [];
    if (effectiveStatus && effectiveStatus !== existing.status) {
      activityDetails.push(
        autoMovedToInProgress
          ? `Tự động chuyển trạng thái từ ${existing.status} sang ${effectiveStatus} khi gán người phụ trách`
          : `Chuyển trạng thái từ ${existing.status} sang ${effectiveStatus}`
      );
    }
    if (body.type && body.type !== existing.type) {
      activityDetails.push(`Đổi loại công việc sang ${body.type}`);
    }
    if (body.priority && body.priority !== existing.priority) {
      activityDetails.push(`Đổi độ ưu tiên sang ${body.priority}`);
    }
    if (body.storyPoints !== undefined && body.storyPoints !== existing.storyPoints) {
      activityDetails.push(
        body.storyPoints ? `Đặt Story Points = ${body.storyPoints}` : "Xóa Story Points"
      );
    }
    if (body.estimatedHours !== undefined && body.estimatedHours !== existing.estimatedHours) {
      activityDetails.push(
        body.estimatedHours ? `Đặt ước lượng ${body.estimatedHours} giờ` : "Xóa ước lượng giờ"
      );
    }
    if (body.sprintId !== undefined && body.sprintId !== existing.sprintId) {
      activityDetails.push(body.sprintId ? "Cập nhật Sprint" : "Đưa về Backlog");
    }
    if (body.epicId !== undefined && body.epicId !== existing.epicId) {
      activityDetails.push(body.epicId ? "Gán vào Epic" : "Gỡ khỏi Epic");
    }
    if (body.assigneeId !== undefined && body.assigneeId !== existing.assigneeId) {
      activityDetails.push("Cập nhật người phụ trách");
    }
    if (body.startDate !== undefined) {
      activityDetails.push(body.startDate ? "Cập nhật ngày bắt đầu" : "Xóa ngày bắt đầu");
    }
    if (body.dueDate !== undefined) {
      activityDetails.push(body.dueDate ? "Cập nhật hạn chót" : "Xóa hạn chót");
    }

    // Tự động ghi dấu mốc startedAt và completedAt theo Status Category
    let nextStartedAt: Date | null | undefined = undefined;
    let nextCompletedAt: Date | null | undefined = undefined;
    if (effectiveStatus && effectiveStatus !== existing.status) {
      if (isStartedStatus(effectiveStatus, projectStatuses) && !existing.startedAt) {
        nextStartedAt = new Date();
      }
      if (targetIsCompleted) {
        nextCompletedAt = new Date();
        if (!existing.startedAt) nextStartedAt = new Date();
      } else if (existingIsCompleted) {
        nextCompletedAt = null;
      }
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        title: body.title !== undefined ? body.title.trim() : undefined,
        description: body.description !== undefined ? body.description : undefined,
        type: body.type,
        status: effectiveStatus,
        priority: body.priority,
        storyPoints: body.storyPoints !== undefined ? body.storyPoints : undefined,
        estimatedHours:
          body.estimatedHours !== undefined ? body.estimatedHours : undefined,
        sprintId: body.sprintId !== undefined ? body.sprintId : undefined,
        epicId: body.epicId !== undefined ? body.epicId : undefined,
        position: body.position,
        assigneeId: body.assigneeId !== undefined ? body.assigneeId : undefined,
        labels: body.labels,
        startDate:
          body.startDate !== undefined
            ? body.startDate
              ? new Date(body.startDate)
              : null
            : undefined,
        dueDate:
          body.dueDate !== undefined
            ? body.dueDate
              ? new Date(body.dueDate)
              : null
            : undefined,
        startedAt: nextStartedAt,
        completedAt: nextCompletedAt,
        activities:
          activityDetails.length > 0
            ? {
                create: {
                  action: "UPDATED",
                  detail: activityDetails.join("; "),
                  actorId: session.user.id,
                },
              }
            : undefined,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
        epic: { select: { id: true, code: true, title: true } },
        sprint: { select: { id: true, name: true, status: true } },
        subtasks: {
          include: {
            assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "asc" },
        },
        watchers: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "asc" },
        },
        outgoingLinks: {
          include: {
            targetTask: {
              select: { id: true, code: true, title: true, status: true, type: true },
            },
          },
        },
        incomingLinks: {
          include: {
            sourceTask: {
              select: { id: true, code: true, title: true, status: true, type: true },
            },
          },
        },
        _count: { select: { comments: true, attachments: true, epicChildren: true } },
      },
    });

    // Tạo thông báo khi đổi người phụ trách hoặc đổi trạng thái công việc
    const notificationsToCreate: Array<{
      type: NotificationType;
      title: string;
      message: string;
      userId: string;
      taskId: string;
      actorId: string;
    }> = [];

    if (
      body.assigneeId &&
      body.assigneeId !== existing.assigneeId &&
      body.assigneeId !== session.user.id
    ) {
      notificationsToCreate.push({
        type: NotificationType.TASK_ASSIGNED,
        title: `Bạn được giao công việc ${updated.code}`,
        message: `${session.user.name ?? "Thành viên"} đã giao "${updated.title}" cho bạn.`,
        userId: body.assigneeId,
        taskId: updated.id,
        actorId: session.user.id,
      });
    }

    if (effectiveStatus && effectiveStatus !== existing.status) {
      const watcherIds = existing.watchers.map((w) => w.userId);
      const statusEvents = buildNotificationEvents({
        type: "TASK_STATUS_CHANGED",
        actorId: session.user.id,
        recipientIds: [updated.assigneeId, existing.creatorId, ...watcherIds],
        title: `${updated.code} đã đổi trạng thái`,
        message: `${session.user.name ?? "Thành viên"} chuyển "${updated.title}" từ ${existing.status} sang ${effectiveStatus}.`,
        taskId: updated.id,
      });
      for (const ev of statusEvents) {
        notificationsToCreate.push({
          type: NotificationType.TASK_STATUS_CHANGED,
          title: ev.title,
          message: ev.message,
          userId: ev.userId,
          taskId: updated.id,
          actorId: session.user.id,
        });
      }

      // Luật Automation: thông báo cho người phụ trách các task vừa được gỡ chặn khi task này hoàn thành
      if (targetIsCompleted && workflowConfig.notifyOnUnblock) {
        const unblockedTasks = [
          ...existing.outgoingLinks
            .filter(
              (l) =>
                l.type === "BLOCKS" && !isCompletedStatus(l.targetTask.status, projectStatuses)
            )
            .map((l) => l.targetTask),
          ...existing.incomingLinks
            .filter(
              (l) =>
                l.type === "IS_BLOCKED_BY" &&
                !isCompletedStatus(l.sourceTask.status, projectStatuses)
            )
            .map((l) => l.sourceTask),
        ];
        for (const t of unblockedTasks) {
          if (t.assigneeId && t.assigneeId !== session.user.id) {
            notificationsToCreate.push({
              type: NotificationType.TASK_BLOCKED,
              title: `${t.code} đã được gỡ chặn`,
              message: `Công việc chặn ${updated.code} ("${updated.title}") vừa hoàn thành — bạn có thể tiếp tục "${t.title}".`,
              userId: t.assigneeId,
              taskId: t.id,
              actorId: session.user.id,
            });
          }
        }
      }
    }

    if (notificationsToCreate.length > 0) {
      await prisma.notification.createMany({ data: notificationsToCreate });
    }

    return NextResponse.json({
      task: updated,
      autoMovedToInProgress,
      blockWarning:
        openBlockerCodes.length > 0 &&
        (effectiveStatus === "IN_PROGRESS" || effectiveStatus === "DONE")
          ? `Lưu ý: ${updated.code} đang bị chặn bởi ${openBlockerCodes.join(", ")}`
          : null,
    });
  } catch (error) {
    console.error("Lỗi cập nhật task:", error);
    return NextResponse.json({ error: "Không thể cập nhật công việc" }, { status: 500 });
  }
}

// Xóa mềm (đưa vào Thùng rác 30 ngày) hoặc xóa vĩnh viễn khi truyền ?permanent=1
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const permanent = searchParams.get("permanent") === "1";

    const existing = await prisma.task.findUnique({
      where: { id },
      include: { project: { select: { workspaceId: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, existing.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không được phép xóa công việc" },
        { status: 403 }
      );
    }

    if (permanent) {
      if (!hasPermission(role, "task:permanent_delete")) {
        return NextResponse.json(
          { error: "Chỉ Chủ sở hữu hoặc Quản trị viên mới có thể xóa vĩnh viễn công việc" },
          { status: 403 }
        );
      }
      await prisma.task.delete({ where: { id } });
      return NextResponse.json({ success: true, permanent: true });
    }

    // Xóa mềm: MANAGER/ADMIN/OWNER xóa được mọi task; MEMBER chỉ xóa mềm task do mình tạo
    if (!hasPermission(role, "task:delete_any") && existing.creatorId !== session.user.id) {
      return NextResponse.json(
        { error: "Thành viên chỉ có thể xóa công việc do chính mình tạo (Quản lý trở lên mới xóa được mọi task)" },
        { status: 403 }
      );
    }

    // Mặc định đưa vào Thùng rác (Soft Delete)
    await prisma.task.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        activities: {
          create: {
            action: "TRASHED",
            detail: "Đã chuyển công việc vào Thùng rác",
            actorId: session.user.id,
          },
        },
      },
    });
    return NextResponse.json({ success: true, softDeleted: true });
  } catch (error) {
    console.error("Lỗi xóa task:", error);
    return NextResponse.json({ error: "Không thể xóa công việc" }, { status: 500 });
  }
}
