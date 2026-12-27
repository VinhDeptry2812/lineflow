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
