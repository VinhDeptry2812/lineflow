import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";

// Lấy nhật ký kiểm toán bảo mật & phân quyền của Workspace (chỉ OWNER / ADMIN)
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId");
    if (!workspaceId) {
      return NextResponse.json({ error: "Thiếu workspaceId" }, { status: 400 });
    }

    const role = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!hasPermission(role, "audit:read")) {
      return NextResponse.json(
        { error: "Chỉ Chủ sở hữu hoặc Quản trị viên mới có quyền xem nhật ký bảo mật" },
        { status: 403 }
      );
    }

    const logs = await prisma.workspaceAuditLog.findMany({
      where: { workspaceId },
      include: {
        actor: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Lỗi tải WorkspaceAuditLog:", error);
    return NextResponse.json(
      { error: "Không thể tải nhật ký phân quyền" },
      { status: 500 }
    );
  }
}
