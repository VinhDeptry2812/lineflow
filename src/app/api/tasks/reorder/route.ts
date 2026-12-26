import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { formatZodError, reorderTasksSchema } from "@/lib/validators";
import { buildNotificationEvents } from "@/lib/notifications";

// Cập nhật hàng loạt thứ tự (position) và trạng thái khi kéo-thả trên Kanban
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
      select: { workspaceId: true },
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

    // Lấy trạng thái trước khi kéo-thả để phát thông báo TASK_STATUS_CHANGED cho các task đổi cột
    const beforeTasks = await prisma.task.findMany({
      where: {
        projectId,
        id: { in: items.map((i) => i.id) },
      },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        assigneeId: true,
        creatorId: true,
      },
    });
    const beforeMap = new Map(beforeTasks.map((t) => [t.id, t]));

    await prisma.$transaction(
      items.map((item) =>
        prisma.task.updateMany({
          where: { id: item.id, projectId },
          data: {
            status: item.status,
            position: item.position,
          },
        })
      )
    );

    const statusNotifications: Array<{
      type: NotificationType;
      title: string;
      message: string;
      userId: string;
      taskId: string;
      actorId: string;
    }> = [];

    for (const item of items) {
      const prev = beforeMap.get(item.id);
      if (!prev || prev.status === item.status) continue;
      const events = buildNotificationEvents({
        type: "TASK_STATUS_CHANGED",
        actorId: session.user.id,
        recipientIds: [prev.assigneeId, prev.creatorId],
        title: `${prev.code} đã đổi trạng thái`,
        message: `${session.user.name ?? "Thành viên"} kéo "${prev.title}" từ ${prev.status} sang ${item.status}.`,
        taskId: prev.id,
      });
      for (const ev of events) {
        statusNotifications.push({
          type: NotificationType.TASK_STATUS_CHANGED,
          title: ev.title,
          message: ev.message,
          userId: ev.userId,
          taskId: prev.id,
          actorId: session.user.id,
        });
      }
    }

    if (statusNotifications.length > 0) {
      await prisma.notification.createMany({ data: statusNotifications });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi sắp xếp thứ tự task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
