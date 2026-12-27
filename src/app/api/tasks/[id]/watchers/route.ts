import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";

// Bật/tắt trạng thái theo dõi công việc (Watcher) cho người dùng hiện tại hoặc thành viên cùng Workspace
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id: taskId } = await context.params;
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        project: { select: { workspaceId: true } },
      },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!role) {
      return NextResponse.json({ error: "Không có quyền truy cập công việc này" }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as { userId?: string };
    const targetUserId = body.userId ?? session.user.id;

    // Chỉ cho phép người có quyền chỉnh sửa gắn/gỡ watcher cho người khác; mọi thành viên (kể cả Viewer) đều tự theo dõi được
    if (targetUserId !== session.user.id) {
      if (!canEditTasks(role)) {
        return NextResponse.json(
          { error: "Không có quyền thay đổi người theo dõi khác" },
          { status: 403 }
        );
      }
      const member = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: targetUserId,
            workspaceId: task.project.workspaceId,
          },
        },
        select: { id: true },
      });
      if (!member) {
        return NextResponse.json(
          { error: "Người dùng không thuộc Workspace hiện tại" },
          { status: 400 }
        );
      }
    }

    const existing = await prisma.taskWatcher.findUnique({
      where: {
        taskId_userId: { taskId, userId: targetUserId },
      },
      select: { id: true },
    });

    let watching = false;
    if (existing) {
      await prisma.taskWatcher.delete({ where: { id: existing.id } });
      watching = false;
    } else {
      await prisma.taskWatcher.create({
        data: { taskId, userId: targetUserId },
      });
      watching = true;
    }

    const watchers = await prisma.taskWatcher.findMany({
      where: { taskId },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ watching, watchers });
  } catch (error) {
    console.error("Lỗi cập nhật người theo dõi task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
