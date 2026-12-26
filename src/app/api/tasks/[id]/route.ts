import { NextResponse } from "next/server";
import { IssueType, NotificationType, TaskPriority, TaskStatus } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { buildNotificationEvents } from "@/lib/notifications";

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
        subtasks: { orderBy: { createdAt: "asc" } },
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
        project: { select: { workspaceId: true } },
        incomingLinks: {
          where: { type: "BLOCKS" },
          include: {
            sourceTask: { select: { id: true, code: true, status: true } },
          },
        },
        outgoingLinks: {
          where: { type: "IS_BLOCKED_BY" },
          include: {
            targetTask: { select: { id: true, code: true, status: true } },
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
      type?: IssueType;
      status?: TaskStatus;
      priority?: TaskPriority;
      storyPoints?: number | null;
      sprintId?: string | null;
      epicId?: string | null;
      position?: number;
      assigneeId?: string | null;
      labels?: string[];
      dueDate?: string | null;
    };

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
    if (body.status && body.status !== existing.status) {
      activityDetails.push(`Chuyển trạng thái từ ${existing.status} sang ${body.status}`);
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
    if (body.sprintId !== undefined && body.sprintId !== existing.sprintId) {
      activityDetails.push(body.sprintId ? "Cập nhật Sprint" : "Đưa về Backlog");
    }
    if (body.epicId !== undefined && body.epicId !== existing.epicId) {
      activityDetails.push(body.epicId ? "Gán vào Epic" : "Gỡ khỏi Epic");
    }
    if (body.assigneeId !== undefined && body.assigneeId !== existing.assigneeId) {
      activityDetails.push("Cập nhật người phụ trách");
    }
    if (body.dueDate !== undefined) {
      activityDetails.push(body.dueDate ? "Cập nhật hạn chót" : "Xóa hạn chót");
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        title: body.title !== undefined ? body.title.trim() : undefined,
        description: body.description !== undefined ? body.description : undefined,
        type: body.type,
        status: body.status,
        priority: body.priority,
        storyPoints: body.storyPoints !== undefined ? body.storyPoints : undefined,
        sprintId: body.sprintId !== undefined ? body.sprintId : undefined,
        epicId: body.epicId !== undefined ? body.epicId : undefined,
        position: body.position,
        assigneeId: body.assigneeId !== undefined ? body.assigneeId : undefined,
        labels: body.labels,
        dueDate:
          body.dueDate !== undefined
            ? body.dueDate
              ? new Date(body.dueDate)
              : null
            : undefined,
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
        subtasks: { orderBy: { createdAt: "asc" } },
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

    if (body.status && body.status !== existing.status) {
      const statusEvents = buildNotificationEvents({
        type: "TASK_STATUS_CHANGED",
        actorId: session.user.id,
        recipientIds: [updated.assigneeId, existing.creatorId],
        title: `${updated.code} đã đổi trạng thái`,
        message: `${session.user.name ?? "Thành viên"} chuyển "${updated.title}" từ ${existing.status} sang ${body.status}.`,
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
    }

    if (notificationsToCreate.length > 0) {
      await prisma.notification.createMany({ data: notificationsToCreate });
    }

    // Kiểm tra các task đang chặn (chưa DONE) để trả cảnh báo cho UI
    const blockers = [
      ...existing.incomingLinks
        .filter((l) => l.sourceTask.status !== TaskStatus.DONE)
        .map((l) => l.sourceTask.code),
      ...existing.outgoingLinks
        .filter((l) => l.targetTask.status !== TaskStatus.DONE)
        .map((l) => l.targetTask.code),
    ];

    return NextResponse.json({
      task: updated,
      blockWarning:
        blockers.length > 0 && (body.status === "IN_PROGRESS" || body.status === "DONE")
          ? `Lưu ý: ${updated.code} đang bị chặn bởi ${Array.from(new Set(blockers)).join(", ")}`
          : null,
    });
  } catch (error) {
    console.error("Lỗi cập nhật task:", error);
    return NextResponse.json({ error: "Không thể cập nhật công việc" }, { status: 500 });
  }
}

// Xóa công việc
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

    await prisma.task.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa task:", error);
    return NextResponse.json({ error: "Không thể xóa công việc" }, { status: 500 });
  }
}
