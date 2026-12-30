import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";

// Cấu hình include chuẩn đồng bộ với GET /api/tasks
const SYNC_TASK_INCLUDE = {
  assignee: {
    select: { id: true, name: true, email: true, avatarUrl: true },
  },
  epic: {
    select: { id: true, code: true, title: true },
  },
  sprint: {
    select: { id: true, name: true, status: true },
  },
  subtasks: {
    include: {
      assignee: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
    orderBy: { createdAt: "asc" as const },
  },
  worklogs: {
    select: { hours: true },
  },
  outgoingLinks: {
    include: {
      targetTask: {
        select: { id: true, code: true, title: true, status: true, type: true },
      },
    },
  },
  incomingLinks: {
    include: {
      sourceTask: {
        select: { id: true, code: true, title: true, status: true, type: true },
      },
    },
  },
  _count: {
    select: { comments: true, attachments: true, epicChildren: true },
  },
} satisfies Prisma.TaskInclude;

// Endpoint đồng bộ Realtime nhẹ (Smart Incremental Sync): chỉ trả về các task thay đổi hoặc vừa bị xóa mềm sau mốc `since`
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const sinceRaw = searchParams.get("since");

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

    const role = await getUserWorkspaceRole(
      session.user.id,
      project.workspaceId
    );
    if (!role) {
      return NextResponse.json(
        { error: "Không có quyền truy cập dự án này" },
        { status: 403 }
      );
    }

    const serverTime = new Date();
    const sinceDate = sinceRaw ? new Date(sinceRaw) : null;
    if (!sinceDate || Number.isNaN(sinceDate.getTime())) {
      const totalCount = await prisma.task.count({
        where: { projectId, deletedAt: null },
      });
      return NextResponse.json(
        {
          updatedTasks: [],
          deletedTaskIds: [],
          totalCount,
          serverTime: serverTime.toISOString(),
          fullRefreshRequired: false,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Truy vấn tận dụng composite index @@index([projectId, deletedAt, updatedAt])
    const [rawUpdated, rawDeleted, totalCount] = await Promise.all([
      prisma.task.findMany({
        where: {
          projectId,
          deletedAt: null,
          updatedAt: { gt: sinceDate },
        },
        include: SYNC_TASK_INCLUDE,
        orderBy: { updatedAt: "desc" },
        take: 101,
      }),
      prisma.task.findMany({
        where: {
          projectId,
          deletedAt: { not: null },
          updatedAt: { gt: sinceDate },
        },
        select: { id: true },
        take: 200,
      }),
      prisma.task.count({
        where: { projectId, deletedAt: null },
      }),
    ]);

    if (rawUpdated.length > 100) {
      return NextResponse.json(
        {
          updatedTasks: [],
          deletedTaskIds: [],
          totalCount,
          serverTime: serverTime.toISOString(),
          fullRefreshRequired: true,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const updatedTasks = rawUpdated.map(({ worklogs, ...rest }) => ({
      ...rest,
      loggedHours:
        Math.round(worklogs.reduce((sum, w) => sum + w.hours, 0) * 100) / 100,
    }));

    return NextResponse.json(
      {
        updatedTasks,
        deletedTaskIds: rawDeleted.map((d) => d.id),
        totalCount,
        serverTime: serverTime.toISOString(),
        fullRefreshRequired: false,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    // Bỏ qua lỗi thử prerender của Next.js 16 Cache Components để giữ log build sạch
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      (error as { digest?: string }).digest === "HANGING_PROMISE_REJECTION"
    ) {
      throw error;
    }
    console.error("Lỗi đồng bộ delta task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
