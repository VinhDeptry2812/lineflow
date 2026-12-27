import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole, isWorkspaceAdmin } from "@/lib/permissions";

const createWorklogSchema = z.object({
  hours: z.number().min(0.1, "Tối thiểu 0.1 giờ").max(24, "Tối đa 24 giờ mỗi lần ghi"),
  note: z.string().max(300).optional(),
  loggedAt: z.string().optional(),
});

// Lấy danh sách ghi nhận thời gian (Worklogs) của một công việc
export async function GET(
  _request: Request,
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
      select: { id: true, project: { select: { workspaceId: true } } },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!role) {
      return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
    }

    const worklogs = await prisma.worklog.findMany({
      where: { taskId },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
      },
      orderBy: { loggedAt: "desc" },
      take: 100,
    });

    const totalLoggedHours =
      Math.round(worklogs.reduce((sum, w) => sum + w.hours, 0) * 100) / 100;

    return NextResponse.json({ worklogs, totalLoggedHours });
  } catch (error) {
    console.error("Lỗi tải worklogs:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Ghi nhận thêm thời gian thực hiện công việc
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
      select: { id: true, code: true, project: { select: { workspaceId: true } } },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không thể ghi nhận thời gian" },
        { status: 403 }
      );
    }

    const parsed = createWorklogSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu thời gian không hợp lệ" },
        { status: 400 }
      );
    }

    const hours = Math.round(parsed.data.hours * 100) / 100;
    const created = await prisma.worklog.create({
      data: {
        hours,
        note: parsed.data.note?.trim() || null,
        loggedAt: parsed.data.loggedAt ? new Date(parsed.data.loggedAt) : new Date(),
        taskId,
        userId: session.user.id,
      },
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "WORKLOG_ADDED",
        detail: `Ghi nhận ${hours} giờ làm việc${created.note ? `: "${created.note}"` : ""}`,
        taskId,
        actorId: session.user.id,
      },
    });

    return NextResponse.json({ worklog: created }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo worklog:", error);
    return NextResponse.json({ error: "Không thể lưu thời gian làm việc" }, { status: 500 });
  }
}

// Xóa một bản ghi thời gian (chính chủ hoặc ADMIN)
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
    const worklogId = searchParams.get("worklogId");
    if (!worklogId) {
      return NextResponse.json({ error: "Thiếu worklogId" }, { status: 400 });
    }

    const worklog = await prisma.worklog.findFirst({
      where: { id: worklogId, taskId },
      include: { task: { select: { project: { select: { workspaceId: true } } } } },
    });
    if (!worklog) {
      return NextResponse.json({ error: "Không tìm thấy bản ghi thời gian" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, worklog.task.project.workspaceId);
    if (!role || (worklog.userId !== session.user.id && !isWorkspaceAdmin(role))) {
      return NextResponse.json(
        { error: "Bạn không có quyền xóa bản ghi thời gian này" },
        { status: 403 }
      );
    }

    await prisma.worklog.delete({ where: { id: worklogId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa worklog:", error);
    return NextResponse.json({ error: "Không thể xóa bản ghi thời gian" }, { status: 500 });
  }
}
