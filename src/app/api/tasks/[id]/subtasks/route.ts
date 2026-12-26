import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";

// Thêm subtask mới hoặc bật/tắt trạng thái hoàn thành của subtask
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
      include: { project: { select: { workspaceId: true } } },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json({ error: "Không có quyền chỉnh sửa" }, { status: 403 });
    }

    const { title, subtaskId, completed } = (await request.json()) as {
      title?: string;
      subtaskId?: string;
      completed?: boolean;
    };

    if (subtaskId && completed !== undefined) {
      const updated = await prisma.subtask.update({
        where: { id: subtaskId },
        data: { completed },
      });
      return NextResponse.json({ subtask: updated });
    }

    if (title && title.trim()) {
      const created = await prisma.subtask.create({
        data: {
          title: title.trim(),
          taskId,
        },
      });
      return NextResponse.json({ subtask: created }, { status: 201 });
    }

    return NextResponse.json({ error: "Dữ liệu subtask không hợp lệ" }, { status: 400 });
  } catch (error) {
    console.error("Lỗi xử lý subtask:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Xóa một công việc con (subtask)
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
    const subtaskId = searchParams.get("subtaskId");

    if (!subtaskId) {
      return NextResponse.json({ error: "Thiếu subtaskId" }, { status: 400 });
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: { select: { workspaceId: true } } },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json({ error: "Không có quyền xóa subtask" }, { status: 403 });
    }

    await prisma.subtask.deleteMany({
      where: { id: subtaskId, taskId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa subtask:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
