import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";

// Khôi phục công việc từ Thùng rác (Soft Delete -> Hoạt động bình thường)
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.task.findUnique({
      where: { id },
      include: { project: { select: { workspaceId: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, existing.project.workspaceId);
    if (!hasPermission(role, "task:restore")) {
      return NextResponse.json(
        { error: "Chỉ Quản lý dự án (MANAGER) trở lên mới có quyền khôi phục công việc" },
        { status: 403 }
      );
    }

    const restored = await prisma.task.update({
      where: { id },
      data: {
        deletedAt: null,
        activities: {
          create: {
            action: "RESTORED",
            detail: "Đã khôi phục công việc từ Thùng rác",
            actorId: session.user.id,
          },
        },
      },
    });

    return NextResponse.json({ task: restored });
  } catch (error) {
    console.error("Lỗi khôi phục task:", error);
    return NextResponse.json({ error: "Không thể khôi phục công việc" }, { status: 500 });
  }
}
