import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { getGeminiModel, hasGeminiApiKey, isAiQuotaOrKeyError } from "@/lib/ai";
import { buildServerTimingHeader, getOrCreateRequestId, logEvent } from "@/lib/logger";
import { getAiLanguageInstruction, resolveRequestLocale } from "@/lib/i18n/server-locale";

// Schema dữ liệu có cấu trúc chuẩn AI SDK v6 (kèm Story Points Fibonacci)
const breakdownResponseSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().describe("Tiêu đề công việc ngắn gọn, rõ ràng bằng tiếng Việt"),
        description: z.string().describe("Mô tả chi tiết cách thực hiện"),
        priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]),
        storyPoints: z
          .union([
            z.literal(1),
            z.literal(2),
            z.literal(3),
            z.literal(5),
            z.literal(8),
            z.literal(13),
          ])
          .describe("Điểm ước lượng Fibonacci"),
        labels: z
          .array(z.string())
          .describe("1-3 nhãn phân loại như Frontend, Backend, AI, UI/UX, Docs"),
        subtasks: z.array(z.string()).describe("2-4 bước nhỏ cần làm"),
      })
    )
    .min(2)
    .max(6),
});

// Hàm tạo dữ liệu Demo Fallback khi chưa có API key hoặc chạm quota 429
function buildFallbackTasks(prompt: string) {
  const shortTopic = prompt.trim().slice(0, 60);
  return {
    source: "demo-fallback",
    tasks: [
      {
        title: `Phân tích yêu cầu & thiết kế dữ liệu: ${shortTopic}`,
        description: "Xác định các bảng dữ liệu, API contract và luồng xử lý chính trước khi code.",
        priority: "HIGH" as const,
        storyPoints: 3 as const,
        labels: ["Architecture", "Backend"],
        subtasks: [
          "Liệt kê các trường dữ liệu cần lưu",
          "Thiết kế API endpoint và kiểm tra phân quyền",
        ],
      },
      {
        title: `Xây dựng giao diện UI/UX cho ${shortTopic}`,
        description: "Thiết kế các component trực quan, hỗ trợ Responsive và trạng thái Loading/Error.",
        priority: "HIGH" as const,
        storyPoints: 5 as const,
        labels: ["Frontend", "UI/UX"],
        subtasks: [
          "Tạo layout và component hiển thị",
          "Kết nối trạng thái tương tác và thông báo lỗi",
        ],
      },
      {
        title: `Kiểm thử luồng end-to-end & tối ưu hiệu năng`,
        description: "Kiểm tra các trường hợp biên, phân quyền người dùng và tốc độ phản hồi.",
        priority: "MEDIUM" as const,
        storyPoints: 2 as const,
        labels: ["Testing", "QA"],
        subtasks: [
          "Test với vai trò Admin, Member và Viewer",
          "Kiểm tra hiển thị trên màn hình di động",
        ],
      },
    ],
  };
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    // Giới hạn tần suất gọi AI chia nhỏ công việc (20 lần / 10 phút / người dùng)
    const rate = checkRateLimit(`ai:breakdown:${session.user.id}`, 20, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn đang gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ít phút." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const { prompt, projectName, projectId, locale: bodyLocale } = (await request.json()) as {
      prompt?: string;
      projectName?: string;
      projectId?: string;
      locale?: "en" | "vi";
    };
    const locale = resolveRequestLocale(request, bodyLocale);

    if (!prompt || prompt.trim().length < 5) {
      return NextResponse.json(
        { error: "Vui lòng nhập mô tả tính năng ít nhất 5 ký tự" },
        { status: 400 }
      );
    }

    if (prompt.trim().length > 2000) {
      return NextResponse.json(
        { error: "Mô tả tính năng tối đa 2000 ký tự" },
        { status: 400 }
      );
    }

    // Đọc tối đa 50 tiêu đề task hiện có trong dự án để tránh AI đề xuất trùng lặp
    let existingTitles: string[] = [];
    const dbStart = performance.now();
    if (projectId) {
      const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: { id: true, workspaceId: true },
      });
      if (project) {
        const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
        if (!role) {
          return NextResponse.json(
            { error: "Bạn không có quyền truy cập dự án này" },
            { status: 403 }
          );
        }
        const recent = await prisma.task.findMany({
          where: { projectId: project.id },
          select: { code: true, title: true },
          orderBy: { createdAt: "desc" },
          take: 50,
        });
        existingTitles = recent.map((t) => `[${t.code}] ${t.title}`);
      }
    }
    const dbDur = performance.now() - dbStart;

    if (!hasGeminiApiKey()) {
      logEvent("warn", {
        event: "ai_fallback_triggered",
        requestId,
        route: "/api/ai/breakdown",
        reason: "missing_api_key",
        statusClass: "2xx",
        durationMs: Math.round(performance.now() - startedAt),
      });
      return NextResponse.json(buildFallbackTasks(prompt), {
        headers: {
          "x-request-id": requestId,
          "Server-Timing": buildServerTimingHeader([
            { name: "db", durMs: dbDur },
            { name: "total", durMs: performance.now() - startedAt },
          ]),
        },
      });
    }

    const aiStart = performance.now();
    try {
      const existingContext =
        existingTitles.length > 0
          ? `\nCác công việc ĐÃ TỒN TẠI trong dự án (tránh đề xuất trùng lặp):\n${existingTitles.join("\n")}\n`
          : "";

      const { output } = await generateText({
        model: getGeminiModel(),
        output: Output.object({ schema: breakdownResponseSchema }),
        prompt: `Bạn là một Technical Project Manager chuyên nghiệp.
Hãy chia nhỏ yêu cầu/tính năng sau đây thành 3 đến 5 công việc (tasks) cụ thể cho dự án "${projectName ?? "SaaS"}", kèm Story Points theo thang Fibonacci (1, 2, 3, 5, 8, 13).
${getAiLanguageInstruction(locale)}${existingContext}
Yêu cầu của người dùng:
${prompt}`,
      });

      const aiDur = performance.now() - aiStart;
      logEvent("info", {
        event: "ai_request_completed",
        requestId,
        route: "/api/ai/breakdown",
        statusClass: "2xx",
        taskCount: output.tasks.length,
        durationMs: Math.round(performance.now() - startedAt),
      });

      return NextResponse.json(
        {
          source: "gemini",
          tasks: output.tasks,
        },
        {
          headers: {
            "x-request-id": requestId,
            "Server-Timing": buildServerTimingHeader([
              { name: "db", durMs: dbDur },
              { name: "ai", durMs: aiDur },
              { name: "total", durMs: performance.now() - startedAt },
            ]),
          },
        }
      );
    } catch (aiErr) {
      if (isAiQuotaOrKeyError(aiErr)) {
        logEvent("warn", {
          event: "ai_fallback_triggered",
          requestId,
          route: "/api/ai/breakdown",
          reason: "quota_or_key_error",
          statusClass: "2xx",
          durationMs: Math.round(performance.now() - startedAt),
        });
        return NextResponse.json(buildFallbackTasks(prompt), {
          headers: { "x-request-id": requestId },
        });
      }
      throw aiErr;
    }
  } catch (error) {
    logEvent("error", {
      event: "ai_request_failed",
      requestId,
      route: "/api/ai/breakdown",
      statusClass: "5xx",
      durationMs: Math.round(performance.now() - startedAt),
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Không thể phân tích yêu cầu lúc này" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
