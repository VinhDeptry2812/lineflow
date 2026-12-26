import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { formatZodError, reorderTasksSchema } from "@/lib/validators";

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

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi sắp xếp thứ tự task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
