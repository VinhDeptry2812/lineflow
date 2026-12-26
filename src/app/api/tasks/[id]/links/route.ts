import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { createTaskLinkSchema, formatZodError } from "@/lib/validators";
import { buildNotificationEvents } from "@/lib/notifications";

// Tạo liên kết phụ thuộc giữa 2 công việc trong cùng dự án
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id: sourceTaskId } = await context.params;
    const parsed = createTaskLinkSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }
    const { targetTaskId, type } = parsed.data;

    if (sourceTaskId === targetTaskId) {
      return NextResponse.json(
        { error: "Không thể tự liên kết công việc với chính nó" },
        { status: 400 }
      );
    }

    const [sourceTask, targetTask] = await Promise.all([
      prisma.task.findUnique({
        where: { id: sourceTaskId },
        include: { project: { select: { workspaceId: true } } },
      }),
      prisma.task.findUnique({
        where: { id: targetTaskId },
        select: {
          id: true,
          code: true,
          title: true,
          projectId: true,
          assigneeId: true,
          creatorId: true,
        },
      }),
    ]);

    if (!sourceTask || !targetTask) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    if (sourceTask.projectId !== targetTask.projectId) {
      return NextResponse.json(
        { error: "Chỉ hỗ trợ liên kết công việc trong cùng dự án" },
        { status: 400 }
      );
    }

    const role = await getUserWorkspaceRole(session.user.id, sourceTask.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không thể tạo liên kết" },
        { status: 403 }
      );
    }

    const link = await prisma.taskLink.create({
      data: {
        type,
        sourceTaskId,
        targetTaskId,
      },
      include: {
        targetTask: {
          select: { id: true, code: true, title: true, status: true, type: true },
        },
        sourceTask: {
          select: { id: true, code: true, title: true, status: true, type: true },
        },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "LINKED",
        detail: `Đã liên kết ${type} với ${targetTask.code}`,
        taskId: sourceTaskId,
        actorId: session.user.id,
      },
    });

    // Phát thông báo TASK_BLOCKED cho người phụ trách công việc bị chặn
    if (type === "BLOCKS" || type === "IS_BLOCKED_BY") {
      const actorId = session.user.id;
      const blockedTask = type === "BLOCKS" ? targetTask : sourceTask;
      const blockerCode = type === "BLOCKS" ? sourceTask.code : targetTask.code;
      const events = buildNotificationEvents({
        type: "TASK_BLOCKED",
        actorId,
        recipientIds: [blockedTask.assigneeId, blockedTask.creatorId],
        title: `${blockedTask.code} đang bị chặn`,
        message: `${session.user.name ?? "Thành viên"} đánh dấu "${blockedTask.title}" bị chặn bởi ${blockerCode}.`,
        taskId: blockedTask.id,
      });

      if (events.length > 0) {
        await prisma.notification.createMany({
          data: events.map((ev) => ({
            type: NotificationType.TASK_BLOCKED,
            title: ev.title,
            message: ev.message,
            userId: ev.userId,
            taskId: blockedTask.id,
            actorId,
          })),
        });
      }
    }

    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo liên kết task:", error);
    return NextResponse.json(
      { error: "Liên kết đã tồn tại hoặc không hợp lệ" },
      { status: 400 }
    );
  }
}

// Xóa liên kết phụ thuộc theo linkId
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id: taskId } = await context.params;
    const { searchParams } = new URL(request.url);
    const linkId = searchParams.get("linkId");

    if (!linkId) {
      return NextResponse.json({ error: "Thiếu linkId" }, { status: 400 });
    }

    const link = await prisma.taskLink.findUnique({
      where: { id: linkId },
      include: {
        sourceTask: { include: { project: { select: { workspaceId: true } } } },
      },
    });

    if (!link || (link.sourceTaskId !== taskId && link.targetTaskId !== taskId)) {
      return NextResponse.json({ error: "Không tìm thấy liên kết" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(
      session.user.id,
      link.sourceTask.project.workspaceId
    );
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không thể xóa liên kết" },
        { status: 403 }
      );
    }

    await prisma.taskLink.delete({ where: { id: linkId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa liên kết task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
