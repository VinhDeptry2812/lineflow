import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";

// Lấy nhật ký hoạt động gần đây của một Dự án
export async function GET(request: Request) {
  // Gọi auth() ngoài khối try/catch để Next.js 16 tự nhận diện dynamic route khi build
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json({ error: "Thiếu projectId" }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { workspaceId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!role) {
      return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
    }

    const activities = await prisma.activityLog.findMany({
      where: {
        task: { projectId },
      },
      include: {
        actor: { select: { id: true, name: true, avatarUrl: true } },
        task: { select: { id: true, code: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    return NextResponse.json({ activities });
  } catch (error) {
    console.error("Lỗi tải nhật ký hoạt động:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
