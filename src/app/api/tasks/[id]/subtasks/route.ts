import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { parseWorkflowConfig } from "@/lib/workflow";
import { isCompletedStatus, parseProjectStatuses } from "@/lib/project-schema";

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
      include: {
        project: { select: { workspaceId: true, workflowConfig: true, customStatuses: true } },
        incomingLinks: {
          where: { type: "BLOCKS" },
          include: { sourceTask: { select: { status: true } } },
        },
        outgoingLinks: {
          where: { type: "IS_BLOCKED_BY" },
          include: { targetTask: { select: { status: true } } },
        },
      },
    });

    if (!task || task.deletedAt) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json({ error: "Không có quyền chỉnh sửa" }, { status: 403 });
    }

    const { title, subtaskId, completed, assigneeId, dueDate } = (await request.json()) as {
      title?: string;
      subtaskId?: string;
      completed?: boolean;
      assigneeId?: string | null;
      dueDate?: string | null;
    };

    if (subtaskId && completed !== undefined) {
      // Chống IDOR chéo Task/Workspace: xác minh subtask thuộc đúng công việc hiện tại
      const targetSubtask = await prisma.subtask.findFirst({
        where: { id: subtaskId, taskId },
        select: { id: true },
      });
      if (!targetSubtask) {
        return NextResponse.json(
          { error: "Không tìm thấy công việc con thuộc công việc này" },
          { status: 404 }
        );
      }

      const updated = await prisma.subtask.update({
        where: { id: subtaskId },
        data: { completed },
        include: {
          assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
        },
      });

      // Luật Automation: tự động chuyển Task cha sang cột COMPLETED khi 100% Subtasks đã hoàn thành
      let autoCompletedTask = false;
      const wf = parseWorkflowConfig(task.project.workflowConfig);
      const projectStatuses = parseProjectStatuses(task.project.customStatuses);
      const completedStatusId =
        projectStatuses.find((s) => s.category === "COMPLETED")?.id ?? "DONE";

      if (
        completed &&
        wf.autoDoneOnAllSubtasks &&
        !isCompletedStatus(task.status, projectStatuses)
      ) {
        const allSubtasks = await prisma.subtask.findMany({
          where: { taskId },
          select: { completed: true },
        });
        const hasOpenBlocker =
          task.incomingLinks.some(
            (l) => !isCompletedStatus(l.sourceTask.status, projectStatuses)
          ) ||
          task.outgoingLinks.some(
            (l) => !isCompletedStatus(l.targetTask.status, projectStatuses)
          );

        if (
          allSubtasks.length > 0 &&
          allSubtasks.every((s) => s.completed) &&
          (!wf.blockDoneIfBlocked || !hasOpenBlocker)
        ) {
          await prisma.task.update({
            where: { id: taskId },
            data: {
              status: completedStatusId,
              completedAt: new Date(),
              startedAt: task.startedAt ?? new Date(),
              activities: {
                create: {
                  action: "AUTOMATION",
                  detail: "Tự động chuyển sang Hoàn thành (100% Subtasks đã xong)",
                  actorId: session.user.id,
                },
              },
            },
          });
          autoCompletedTask = true;
        }
      }

      return NextResponse.json({ subtask: updated, autoCompletedTask });
    }

    if (title && title.trim()) {
      // Kiểm tra người phụ trách subtask thuộc cùng Workspace (chống IDOR)
      if (assigneeId) {
        const member = await prisma.workspaceMember.findUnique({
          where: {
            userId_workspaceId: {
              userId: assigneeId,
              workspaceId: task.project.workspaceId,
            },
          },
          select: { id: true },
        });
        if (!member) {
          return NextResponse.json(
            { error: "Người phụ trách không thuộc Workspace hiện tại" },
            { status: 400 }
          );
        }
      }

      const created = await prisma.subtask.create({
        data: {
          title: title.trim(),
          taskId,
          assigneeId: assigneeId || null,
          dueDate: dueDate ? new Date(dueDate) : null,
        },
        include: {
          assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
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

// Cập nhật thông tin chi tiết của một subtask (tiêu đề, người phụ trách, hạn chót)
export async function PATCH(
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
      select: { id: true, project: { select: { workspaceId: true } } },
    });
    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json({ error: "Không có quyền chỉnh sửa" }, { status: 403 });
    }

    const body = (await request.json()) as {
      subtaskId?: string;
      title?: string;
      assigneeId?: string | null;
      dueDate?: string | null;
    };

    if (!body.subtaskId) {
      return NextResponse.json({ error: "Thiếu subtaskId" }, { status: 400 });
    }

    const existingSubtask = await prisma.subtask.findFirst({
      where: { id: body.subtaskId, taskId },
      select: { id: true },
    });
    if (!existingSubtask) {
      return NextResponse.json({ error: "Không tìm thấy việc con" }, { status: 404 });
    }

    if (body.assigneeId) {
      const member = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: body.assigneeId,
            workspaceId: task.project.workspaceId,
          },
        },
        select: { id: true },
      });
      if (!member) {
        return NextResponse.json(
          { error: "Người phụ trách không thuộc Workspace hiện tại" },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.subtask.update({
      where: { id: body.subtaskId },
      data: {
        ...(body.title !== undefined && body.title.trim()
          ? { title: body.title.trim() }
          : {}),
        ...(body.assigneeId !== undefined ? { assigneeId: body.assigneeId || null } : {}),
        ...(body.dueDate !== undefined
          ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
          : {}),
      },
      include: {
        assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ subtask: updated });
  } catch (error) {
    console.error("Lỗi cập nhật subtask:", error);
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
      include: {
        project: { select: { workspaceId: true, workflowConfig: true, customStatuses: true } },
        incomingLinks: {
          where: { type: "BLOCKS" },
          include: { sourceTask: { select: { status: true } } },
        },
        outgoingLinks: {
          where: { type: "IS_BLOCKED_BY" },
          include: { targetTask: { select: { status: true } } },
        },
      },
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
