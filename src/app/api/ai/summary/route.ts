import { NextResponse } from "next/server";
import { streamText } from "ai";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { getGeminiModel, hasGeminiApiKey, isAiQuotaOrKeyError } from "@/lib/ai";
import { buildServerTimingHeader, getOrCreateRequestId, logEvent } from "@/lib/logger";
import { getAiLanguageInstruction, resolveRequestLocale } from "@/lib/i18n/server-locale";

// Tạo phản hồi streaming dạng văn bản thuần cho chế độ Demo Fallback
function streamPlainText(text: string, headers: Record<string, string>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

// Endpoint AI Tóm tắt tiến độ dự án hỗ trợ Streaming + Phân tích Sprint, Quá hạn & Workload
export async function POST(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    // Giới hạn tần suất gọi AI tóm tắt (20 lần / 10 phút / người dùng)
    const rate = checkRateLimit(`ai:summary:${session.user.id}`, 20, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn đang gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ít phút." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const { projectId, locale: bodyLocale } = (await request.json()) as {
      projectId?: string;
      locale?: "en" | "vi";
    };
    const locale = resolveRequestLocale(request, bodyLocale);
    if (!projectId) {
      return NextResponse.json({ error: "Thiếu projectId" }, { status: 400 });
    }

    const dbStart = performance.now();
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        tasks: {
          where: { deletedAt: null },
          include: {
            assignee: { select: { name: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 200,
        },
        sprints: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });
    const dbDur = performance.now() - dbStart;

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    // Chống Cross-Tenant IDOR
    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!role) {
      return NextResponse.json(
        { error: "Bạn không có quyền truy cập dự án này" },
        { status: 403 }
      );
    }

    const now = new Date();
    const total = project.tasks.length;
    const done = project.tasks.filter((t) => t.status === "DONE").length;
    const inProgress = project.tasks.filter((t) => t.status === "IN_PROGRESS").length;
    const urgent = project.tasks.filter((t) => t.priority === "URGENT" && t.status !== "DONE");
    const overdue = project.tasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "DONE"
    );
    const activeSprint = project.sprints.find((s) => s.status === "ACTIVE") ?? project.sprints[0];

    // Tính phân bổ tải công việc theo thành viên
    const workloadMap = new Map<string, number>();
    for (const t of project.tasks) {
      if (t.status === "DONE") continue;
      const name = t.assignee?.name ?? "Chưa giao";
      workloadMap.set(name, (workloadMap.get(name) ?? 0) + 1);
    }
    const workloadLines = Array.from(workloadMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => `${name}: ${count} việc`);

    const buildFallbackSummary = () => {
      const ratePct = total > 0 ? Math.round((done / total) * 100) : 0;
      const sprintLine = activeSprint
        ? `- **Sprint hiện tại (${activeSprint.name}):** đang theo dõi cùng ${total} công việc tổng thể.`
        : `- Dự án chưa có Sprint nào đang chạy.`;

      return [
        `📊 **Báo cáo tiến độ dự án "${project.name}"** *(Chế độ Demo Fallback)*:`,
        `- **Tỷ lệ hoàn thành:** **${done}/${total} công việc (${ratePct}%)**, hiện có **${inProgress}** việc đang triển khai.`,
        sprintLine,
        overdue.length > 0
          ? `- ⏰ **Quá hạn (${overdue.length} việc):** ${overdue.slice(0, 4).map((u) => `\`${u.code}\``).join(", ")}.`
          : `- ✅ Không có công việc nào quá hạn chót.`,
        urgent.length > 0
          ? `- ⚠️ **Khẩn cấp tồn đọng (${urgent.length} việc):** ${urgent.slice(0, 4).map((u) => `\`${u.code}\``).join(", ")}.`
          : `- ✅ Không có công việc mức Khẩn cấp nào bị tồn đọng.`,
        workloadLines.length > 0
          ? `- 👥 **Phân bổ tải hiện tại:** ${workloadLines.join(" · ")}.`
          : "",
        `- 💡 **Hành động ưu tiên:** Tập trung dứt điểm các công việc quá hạn/khẩn cấp ở cột *In Progress* trước khi nhận thêm việc mới.`,
      ]
        .filter(Boolean)
        .join("\n");
    };

    const baseHeaders = {
      "x-request-id": requestId,
      "Server-Timing": buildServerTimingHeader([
        { name: "db", durMs: dbDur },
        { name: "total", durMs: performance.now() - startedAt },
      ]),
    };

    if (!hasGeminiApiKey()) {
      logEvent("warn", {
        event: "ai_fallback_triggered",
        requestId,
        route: "/api/ai/summary",
        reason: "missing_api_key",
        statusClass: "2xx",
        durationMs: Math.round(performance.now() - startedAt),
      });
      return streamPlainText(buildFallbackSummary(), {
        ...baseHeaders,
        "X-AI-Source": "demo-fallback",
      });
    }

    const taskLines = project.tasks
      .slice(0, 80)
      .map(
        (t) =>
          `- [${t.code}] ${t.title} | Trạng thái: ${t.status} | Ưu tiên: ${t.priority} | SP: ${t.storyPoints ?? "-"} | Hạn: ${t.dueDate ? t.dueDate.toISOString().slice(0, 10) : "-"} | Phụ trách: ${t.assignee?.name ?? "Chưa giao"}`
      )
      .join("\n");

    try {
      const result = streamText({
        model: getGeminiModel(),
        prompt: `Bạn là Trợ lý Quản lý Dự án AI chuyên nghiệp. ${getAiLanguageInstruction(locale)} Dựa vào dữ liệu thực tế của dự án "${project.name}", hãy viết bản tóm tắt điều hành súc tích (4-6 gạch đầu dòng Markdown) gồm:
1. Tỷ lệ hoàn thành & tình hình Sprint hiện tại (${activeSprint ? `${activeSprint.name} - trạng thái ${activeSprint.status}` : "Chưa có Sprint active"}).
2. Cảnh báo công việc quá hạn (${overdue.length} việc) & khẩn cấp chưa xong (${urgent.length} việc).
3. Nhận xét phân bổ tải thành viên (${workloadLines.join(", ") || "Chưa phân công"}).
4. 1-2 gợi ý hành động ưu tiên ngay hôm nay.

Danh sách công việc:
${taskLines}`,
        onFinish: () => {
          logEvent("info", {
            event: "ai_request_completed",
            requestId,
            route: "/api/ai/summary",
            statusClass: "2xx",
            durationMs: Math.round(performance.now() - startedAt),
          });
        },
      });

      return result.toTextStreamResponse({
        headers: {
          ...baseHeaders,
          "X-AI-Source": "gemini",
        },
      });
    } catch (aiErr) {
      if (isAiQuotaOrKeyError(aiErr)) {
        logEvent("warn", {
          event: "ai_fallback_triggered",
          requestId,
          route: "/api/ai/summary",
          reason: "quota_or_key_error",
          statusClass: "2xx",
          durationMs: Math.round(performance.now() - startedAt),
        });
        return streamPlainText(buildFallbackSummary(), {
          ...baseHeaders,
          "X-AI-Source": "demo-fallback",
        });
      }
      throw aiErr;
    }
  } catch (error) {
    logEvent("error", {
      event: "ai_request_failed",
      requestId,
      route: "/api/ai/summary",
      statusClass: "5xx",
      durationMs: Math.round(performance.now() - startedAt),
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Không thể tóm tắt tiến độ lúc này" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
