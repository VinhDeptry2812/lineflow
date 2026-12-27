import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { createSprintSchema, formatZodError } from "@/lib/validators";

// Lấy danh sách Sprint của một dự án
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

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
      return NextResponse.json({ error: "Không có quyền truy cập dự án này" }, { status: 403 });
    }

    const sprints = await prisma.sprint.findMany({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }],
    });

    return NextResponse.json({ sprints });
  } catch (error) {
    console.error("Lỗi lấy danh sách Sprint:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Tạo Sprint mới (mặc định trạng thái PLANNING)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const parsed = createSprintSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }
    const body = parsed.data;

    const project = await prisma.project.findUnique({
      where: { id: body.projectId },
      select: { workspaceId: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!hasPermission(role, "sprint:manage")) {
      return NextResponse.json(
        { error: "Chỉ Quản lý dự án (MANAGER) trở lên mới được tạo Sprint" },
        { status: 403 }
      );
    }

    const sprint = await prisma.sprint.create({
      data: {
        name: body.name.trim(),
        goal: body.goal?.trim() || null,
        startDate: body.startDate ? new Date(body.startDate) : null,
        endDate: body.endDate ? new Date(body.endDate) : null,
        projectId: body.projectId,
      },
    });

    return NextResponse.json({ sprint }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo Sprint:", error);
    return NextResponse.json({ error: "Không thể tạo Sprint" }, { status: 500 });
  }
}
