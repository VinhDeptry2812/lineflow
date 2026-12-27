import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";
import { buildServerTimingHeader, getOrCreateRequestId, logEvent } from "@/lib/logger";

// Lấy lịch sử hội thoại AI Copilot theo người dùng và dự án
export async function GET(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) {
      return NextResponse.json({ error: "Thiếu projectId" }, { status: 400 });
    }

    const dbStart = performance.now();
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, workspaceId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!role) {
      return NextResponse.json({ error: "Không có quyền truy cập dự án này" }, { status: 403 });
    }

    // Lấy 50 tin nhắn gần nhất theo thứ tự thời gian tăng dần
    const rows = await prisma.aiChatMessage.findMany({
      where: {
        userId: session.user.id,
        projectId,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const dbDur = performance.now() - dbStart;
    const totalDur = performance.now() - startedAt;

    return NextResponse.json(
      {
        messages: rows.reverse().map((r) => ({
          id: r.id,
          role: r.role,
          content: r.content,
          toolCalls: r.toolCalls,
          createdAt: r.createdAt.toISOString(),
        })),
      },
      {
        headers: {
          "x-request-id": requestId,
          "Server-Timing": buildServerTimingHeader([
            { name: "db", durMs: dbDur },
            { name: "total", durMs: totalDur },
          ]),
        },
      }
    );
  } catch (error) {
    logEvent("error", {
      event: "ai_copilot_history_get_failed",
      requestId,
      route: "/api/ai/copilot/history",
      statusClass: "5xx",
      durationMs: Math.round(performance.now() - startedAt),
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Không thể tải lịch sử hội thoại AI" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}

// Xóa toàn bộ lịch sử hội thoại AI Copilot của người dùng trong dự án hiện tại
export async function DELETE(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) {
      return NextResponse.json({ error: "Thiếu projectId" }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, workspaceId: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!role) {
      return NextResponse.json({ error: "Không có quyền truy cập dự án này" }, { status: 403 });
    }

    const deleted = await prisma.aiChatMessage.deleteMany({
      where: {
        userId: session.user.id,
        projectId,
      },
    });

    logEvent("info", {
      event: "ai_copilot_history_cleared",
      requestId,
      route: "/api/ai/copilot/history",
      statusClass: "2xx",
      deletedCount: deleted.count,
      durationMs: Math.round(performance.now() - startedAt),
    });

    return NextResponse.json(
      { ok: true, deletedCount: deleted.count },
      { headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    logEvent("error", {
      event: "ai_copilot_history_delete_failed",
      requestId,
      route: "/api/ai/copilot/history",
      statusClass: "5xx",
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Không thể xóa lịch sử hội thoại AI" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
