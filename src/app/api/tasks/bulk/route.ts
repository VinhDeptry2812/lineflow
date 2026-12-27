import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { bulkTaskActionSchema, formatZodError } from "@/lib/validators";

// Thao tác hàng loạt (cập nhật trạng thái / ưu tiên / sprint hoặc xóa) trong 1 transaction an toàn
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const parsed = bulkTaskActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { taskIds, action, status, priority, sprintId } = parsed.data;
    const uniqueTaskIds = Array.from(new Set(taskIds));

    // Lấy toàn bộ task được chọn kèm thông tin workspace để chống IDOR chéo Workspace
    const targetTasks = await prisma.task.findMany({
      where: { id: { in: uniqueTaskIds } },
      select: {
        id: true,
        projectId: true,
        project: { select: { workspaceId: true } },
      },
    });

    if (targetTasks.length !== uniqueTaskIds.length) {
      return NextResponse.json(
        { error: "Một số công việc không tồn tại hoặc đã bị xóa" },
        { status: 404 }
      );
    }

    // Xác minh quyền chỉnh sửa trên MỌI workspace liên quan
    const workspaceIds = Array.from(
      new Set(targetTasks.map((t) => t.project.workspaceId))
    );
    for (const wsId of workspaceIds) {
      const role = await getUserWorkspaceRole(session.user.id, wsId);
      const requiredPerm = action === "delete" ? "task:delete_any" : "task:edit";
      if (!hasPermission(role, requiredPerm)) {
        return NextResponse.json(
          {
            error:
              action === "delete"
                ? "Chỉ Quản lý dự án (MANAGER) trở lên mới được xóa hàng loạt công việc"
                : "Bạn không có quyền thao tác hàng loạt trên công việc thuộc Workspace này",
          },
          { status: 403 }
        );
      }
    }

    // Nếu gán vào Sprint cụ thể, xác minh Sprint thuộc đúng dự án của tất cả các task đã chọn
    if (action === "update" && sprintId) {
      const projectIds = Array.from(new Set(targetTasks.map((t) => t.projectId)));
      if (projectIds.length !== 1) {
        return NextResponse.json(
          { error: "Chỉ có thể gán Sprint hàng loạt cho các công việc trong cùng một dự án" },
          { status: 400 }
        );
      }
      const sprint = await prisma.sprint.findFirst({
        where: { id: sprintId, projectId: projectIds[0] },
        select: { id: true },
      });
      if (!sprint) {
        return NextResponse.json(
          { error: "Sprint không thuộc dự án hiện tại" },
          { status: 400 }
        );
      }
    }

    const actorId = session.user.id;

    if (action === "delete") {
      const deleted = await prisma.$transaction(async (tx) => {
        return tx.task.deleteMany({
          where: { id: { in: uniqueTaskIds } },
        });
      });

      return NextResponse.json({
        success: true,
        affectedCount: deleted.count,
      });
    }

    const changeParts: string[] = [];
    if (status !== undefined) changeParts.push(`trạng thái -> ${status}`);
    if (priority !== undefined) changeParts.push(`ưu tiên -> ${priority}`);
    if (sprintId !== undefined) {
      changeParts.push(sprintId ? "gán vào Sprint" : "đưa về Backlog");
    }
    const detailText = `Cập nhật hàng loạt: ${changeParts.join(", ")}`;

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.task.updateMany({
        where: { id: { in: uniqueTaskIds } },
        data: {
          ...(status !== undefined ? { status } : {}),
          ...(priority !== undefined ? { priority } : {}),
          ...(sprintId !== undefined ? { sprintId } : {}),
        },
      });

      await tx.activityLog.createMany({
        data: uniqueTaskIds.map((taskId) => ({
          action: "BULK_UPDATED",
          detail: detailText,
          taskId,
          actorId,
        })),
      });

      return res;
    });

    return NextResponse.json({
      success: true,
      affectedCount: updated.count,
    });
  } catch (error) {
    console.error("Lỗi thao tác hàng loạt công việc:", error);
    return NextResponse.json(
      { error: "Không thể thực hiện thao tác hàng loạt" },
      { status: 500 }
    );
  }
}
