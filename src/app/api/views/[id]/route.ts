import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, isWorkspaceAdmin } from "@/lib/permissions";

// Xóa Saved View (chỉ người tạo hoặc Admin Workspace mới được xóa)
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
    const view = await prisma.savedView.findUnique({ where: { id } });
    if (!view) {
      return NextResponse.json(
        { error: "Không tìm thấy chế độ xem" },
        { status: 404 }
      );
    }

    const role = await getUserWorkspaceRole(session.user.id, view.workspaceId);
    if (view.creatorId !== session.user.id && !isWorkspaceAdmin(role)) {
      return NextResponse.json(
        { error: "Bạn không có quyền xóa chế độ xem này" },
        { status: 403 }
      );
    }

    await prisma.savedView.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Lỗi xóa Saved View:", error);
    return NextResponse.json(
      { error: "Không thể xóa chế độ xem" },
      { status: 500 }
    );
  }
}
