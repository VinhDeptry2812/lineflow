import { NextResponse } from "next/server";
import { SprintStatus, TaskStatus } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { parseProjectStatuses } from "@/lib/project-schema";
import { dispatchProjectIntegrationEvent } from "@/lib/integrations";

// Cập nhật Sprint: chỉnh sửa thông tin, Bắt đầu (ACTIVE), hoặc Hoàn thành (COMPLETED)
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
    const existing = await prisma.sprint.findUnique({
      where: { id },
      include: {
        project: {
          select: {
            name: true,
            workspaceId: true,
            customStatuses: true,
            integrationsConfig: true,
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy Sprint" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, existing.project.workspaceId);
    if (!hasPermission(role, "sprint:manage")) {
      return NextResponse.json(
        { error: "Chỉ Quản lý dự án (MANAGER) trở lên mới có thể chỉnh sửa Sprint" },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      name?: string;
      goal?: string | null;
      status?: SprintStatus;
      startDate?: string | null;
      endDate?: string | null;
      moveIncompleteToSprintId?: string | null; // null = đưa về Backlog
    };

    // Nếu chuyển sang ACTIVE: kiểm tra không có Sprint nào khác đang ACTIVE trong cùng dự án
    if (body.status === SprintStatus.ACTIVE && existing.status !== SprintStatus.ACTIVE) {
      const otherActive = await prisma.sprint.findFirst({
        where: {
          projectId: existing.projectId,
          status: SprintStatus.ACTIVE,
          id: { not: id },
        },
      });
      if (otherActive) {
        return NextResponse.json(
          { error: `Đang có "${otherActive.name}" hoạt động. Hãy hoàn thành trước khi bắt đầu Sprint mới.` },
          { status: 409 }
        );
      }
    }

    // Chống Cross-Project IDOR: nếu có Sprint đích khi hoàn thành, xác minh thuộc cùng dự án
    if (body.moveIncompleteToSprintId) {
      if (body.moveIncompleteToSprintId === id) {
        return NextResponse.json(
          { error: "Không thể chuyển công việc sang chính Sprint đang hoàn thành" },
          { status: 400 }
        );
      }
      const targetSprint = await prisma.sprint.findFirst({
        where: {
          id: body.moveIncompleteToSprintId,
          projectId: existing.projectId,
        },
        select: { id: true },
      });
      if (!targetSprint) {
        return NextResponse.json(
          { error: "Sprint đích không thuộc dự án hiện tại" },
          { status: 400 }
        );
      }
    }

    // Nếu hoàn thành Sprint: chuyển các task chưa hoàn thành sang Sprint kế tiếp hoặc Backlog trong transaction
    const projectStatuses = parseProjectStatuses(existing.project.customStatuses);
    const completedKeys = projectStatuses
      .filter((s) => s.category === "COMPLETED")
      .map((s) => s.id);
    const doneKeys = completedKeys.length > 0 ? completedKeys : [TaskStatus.DONE];

    const updated = await prisma.$transaction(async (tx) => {
      if (body.status === SprintStatus.COMPLETED && existing.status !== SprintStatus.COMPLETED) {
        await tx.task.updateMany({
          where: {
            sprintId: id,
            status: { notIn: doneKeys },
          },
          data: {
            sprintId: body.moveIncompleteToSprintId ?? null,
          },
        });
      }

      return tx.sprint.update({
        where: { id },
        data: {
          name: body.name !== undefined ? body.name.trim() : undefined,
          goal: body.goal !== undefined ? body.goal?.trim() || null : undefined,
          status: body.status,
          startDate:
            body.startDate !== undefined
              ? body.startDate
                ? new Date(body.startDate)
                : null
              : body.status === SprintStatus.ACTIVE && !existing.startDate
                ? new Date()
                : undefined,
          endDate:
            body.endDate !== undefined
              ? body.endDate
                ? new Date(body.endDate)
                : null
              : body.status === SprintStatus.ACTIVE && !existing.endDate
                ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
                : undefined,
        },
      });
    });

    // Đẩy thông báo hoàn thành Sprint ra Discord / Telegram nếu đã cấu hình
    if (
      body.status === SprintStatus.COMPLETED &&
      existing.status !== SprintStatus.COMPLETED &&
      existing.project.integrationsConfig
    ) {
      void dispatchProjectIntegrationEvent(existing.project.integrationsConfig, {
        type: "sprintCompleted",
        projectName: existing.project.name,
        actorName: session.user.name ?? "Thành viên",
        sprintName: updated.name,
      });
    }

    return NextResponse.json({ sprint: updated });
  } catch (error) {
    console.error("Lỗi cập nhật Sprint:", error);
    return NextResponse.json({ error: "Không thể cập nhật Sprint" }, { status: 500 });
  }
}

// Xóa Sprint (đưa các task bên trong về Backlog)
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
    const existing = await prisma.sprint.findUnique({
      where: { id },
      include: { project: { select: { workspaceId: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy Sprint" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, existing.project.workspaceId);
    if (!hasPermission(role, "sprint:manage")) {
      return NextResponse.json(
        { error: "Chỉ Quản lý dự án (MANAGER) trở lên mới có thể xóa Sprint" },
        { status: 403 }
      );
    }

    await prisma.sprint.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa Sprint:", error);
    return NextResponse.json({ error: "Không thể xóa Sprint" }, { status: 500 });
  }
}
