import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";

const createViewSchema = z.object({
  workspaceId: z.string().min(1),
  projectId: z.string().optional().nullable(),
  name: z.string().trim().min(2, "Tên chế độ xem tối thiểu 2 ký tự").max(60),
  icon: z.string().max(24).optional(),
  isShared: z.boolean().optional(),
  filters: z.object({
    searchQuery: z.string().optional(),
    statusFilter: z.string().optional(),
    priorityFilter: z.string().optional(),
    assigneeFilter: z.string().optional(),
    typeFilter: z.string().optional(),
    epicFilter: z.string().optional(),
    labelFilter: z.string().optional(),
    overdueOnly: z.boolean().optional(),
  }),
});

// Lấy danh sách Saved Views cá nhân và dùng chung trong Workspace
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId");
    if (!workspaceId) {
      return NextResponse.json({ error: "Thiếu workspaceId" }, { status: 400 });
    }

    const role = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!role) {
      return NextResponse.json(
        { error: "Không có quyền truy cập Workspace này" },
        { status: 403 }
      );
    }

    const views = await prisma.savedView.findMany({
      where: {
        workspaceId,
        OR: [{ creatorId: session.user.id }, { isShared: true }],
      },
      include: {
        creator: { select: { id: true, name: true } },
      },
      orderBy: [{ isShared: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ views });
  } catch (error) {
    console.error("Lỗi lấy Saved Views:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách chế độ xem đã lưu" },
      { status: 500 }
    );
  }
}

// Tạo mới một Saved View (bộ lọc đã lưu)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createViewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const role = await getUserWorkspaceRole(
      session.user.id,
      parsed.data.workspaceId
    );
    if (!role) {
      return NextResponse.json(
        { error: "Không có quyền tạo chế độ xem trong Workspace này" },
        { status: 403 }
      );
    }

    const view = await prisma.savedView.create({
      data: {
        name: parsed.data.name,
        icon: parsed.data.icon ?? "filter",
        filters: parsed.data.filters,
        isShared: Boolean(parsed.data.isShared),
        workspaceId: parsed.data.workspaceId,
        projectId: parsed.data.projectId ?? null,
        creatorId: session.user.id,
      },
      include: {
        creator: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ view }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo Saved View:", error);
    return NextResponse.json(
      { error: "Không thể lưu chế độ xem" },
      { status: 500 }
    );
  }
}
