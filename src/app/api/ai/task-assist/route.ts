import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  findSimilarTasks,
  getGeminiModel,
  hasGeminiApiKey,
  isAiQuotaOrKeyError,
} from "@/lib/ai";
import { buildServerTimingHeader, getOrCreateRequestId, logEvent } from "@/lib/logger";
import { getAiLanguageInstruction, resolveRequestLocale } from "@/lib/i18n/server-locale";

const requestSchema = z.object({
  taskId: z.string().min(1),
  mode: z.enum([
    "improve_description",
    "generate_subtasks",
    "summarize_comments",
    "estimate_and_triage",
  ]),
  title: z.string().max(300).optional(),
  description: z.string().max(6000).optional(),
  type: z.enum(["EPIC", "STORY", "TASK", "BUG"]).optional(),
});

const improveDescriptionSchema = z.object({
  markdown: z.string().describe("Mô tả công việc bằng Markdown chuẩn tiếng Việt"),
});

const generateSubtasksSchema = z.object({
  subtasks: z
    .array(z.string().min(3).max(160))
    .min(3)
    .max(6)
    .describe("Danh sách 3-6 bước nhỏ cụ thể cần thực hiện"),
});

const summarizeCommentsSchema = z.object({
  decisions: z.array(z.string()).describe("Các quyết định chính đã thống nhất"),
  openQuestions: z.array(z.string()).describe("Các điểm còn mở hoặc cần làm rõ"),
  nextSteps: z.array(z.string()).describe("Hành động tiếp theo đề xuất"),
});

const estimateTriageSchema = z.object({
  storyPoints: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(5),
    z.literal(8),
    z.literal(13),
  ]),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]),
  labels: z.array(z.string().max(32)).min(1).max(4),
  rationale: z.string().describe("Giải thích ngắn gọn lý do ước lượng bằng tiếng Việt"),
});

// Endpoint In-context AI cho Task Detail Modal (4 chế độ chuẩn AI SDK v6 + Demo Fallback)
export async function POST(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    const rate = checkRateLimit(`ai:task-assist:${session.user.id}`, 30, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ít phút." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const rawJson = await request.json();
    const locale = resolveRequestLocale(request, rawJson?.locale);
    const parsed = requestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ" }, { status: 400 });
    }

    const { taskId, mode } = parsed.data;
    const dbStart = performance.now();

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: { select: { id: true, name: true, workspaceId: true } },
        subtasks: { select: { title: true, completed: true } },
        comments: {
          include: { author: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
          take: 50,
        },
      },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    // Chống Cross-Tenant IDOR
    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!role) {
      return NextResponse.json({ error: "Không có quyền truy cập công việc này" }, { status: 403 });
    }

    const currentTitle = parsed.data.title?.trim() || task.title;
    const currentDesc = parsed.data.description ?? task.description ?? "";
    const currentType = parsed.data.type ?? task.type;

    // Riêng chế độ ước lượng luôn so khớp trùng lặp trực tiếp trên dữ liệu thật của dự án
    let similarTasks: ReturnType<typeof findSimilarTasks> = [];
    if (mode === "estimate_and_triage") {
      const siblingTasks = await prisma.task.findMany({
        where: { projectId: task.project.id },
        select: { id: true, code: true, title: true, status: true },
        take: 250,
      });
      similarTasks = findSimilarTasks(currentTitle, siblingTasks, {
        excludeTaskId: task.id,
        minSimilarity: 40,
        limit: 3,
      });
    }

    const dbDur = performance.now() - dbStart;

    // Tạo kết quả Demo Fallback nếu thiếu key hoặc Gemini lỗi 429
    const buildFallback = () => {
      if (mode === "improve_description") {
        return {
          source: "demo-fallback",
          markdown: [
            `### Bối cảnh (User Story)`,
            `Là thành viên của dự án **${task.project.name}**, tôi cần hoàn thiện **${currentTitle}** để nâng cao độ ổn định và trải nghiệm sử dụng.`,
            currentDesc.trim() ? `\n**Thông tin hiện có:**\n${currentDesc.trim()}` : "",
            `\n### Tiêu chí nghiệm thu (Acceptance Criteria)`,
            `- [ ] Luồng chính hoạt động đúng trên cả Light Mode và Dark Mode`,
            `- [ ] Xử lý đầy đủ trạng thái Loading, Empty và thông báo lỗi rõ ràng`,
            `- [ ] Kiểm tra phân quyền RBAC (Admin / Member / Viewer) trước khi lưu`,
            `\n### Ghi chú kỹ thuật`,
            `- Đảm bảo tương thích Responsive trên màn hình di động và không phát sinh lỗi console.`,
          ]
            .filter(Boolean)
            .join("\n"),
        };
      }

      if (mode === "generate_subtasks") {
        return {
          source: "demo-fallback",
          subtasks: [
            `Phân tích yêu cầu chi tiết và các trường hợp biên cho "${currentTitle.slice(0, 50)}"`,
            "Thiết kế/cập nhật API và kiểm tra quyền truy cập dữ liệu",
            "Xây dựng giao diện tương tác và trạng thái tải dữ liệu",
            "Viết kiểm thử và rà soát trên trình duyệt (Dark/Light mode)",
          ],
        };
      }

      if (mode === "summarize_comments") {
        if (task.comments.length === 0) {
          return {
            source: "demo-fallback",
            decisions: ["Chưa có bình luận nào để tóm tắt."],
            openQuestions: [],
            nextSteps: ["Bắt đầu trao đổi hoặc cập nhật tiến độ trong phần bình luận."],
          };
        }
        const latest = task.comments[task.comments.length - 1];
        return {
          source: "demo-fallback",
          decisions: [
            `Đã có ${task.comments.length} bình luận thảo luận cho công việc ${task.code}.`,
            `Cập nhật gần nhất từ ${latest.author.name}: "${latest.content.slice(0, 110)}"`,
          ],
          openQuestions: [
            "Xác nhận lại phạm vi triển khai và thời hạn hoàn thành với người phụ trách.",
          ],
          nextSteps: [
            "Hoàn thiện các subtask còn lại và chuyển trạng thái công việc khi xong.",
          ],
        };
      }

      // estimate_and_triage fallback
      const lower = `${currentTitle} ${currentDesc}`.toLowerCase();
      const isBug = currentType === "BUG" || lower.includes("lỗi") || lower.includes("fix");
      const isUrgent = lower.includes("khẩn") || lower.includes("crash") || lower.includes("bảo mật");
      const points = currentDesc.length > 350 ? 8 : currentDesc.length > 120 ? 5 : 3;
      return {
        source: "demo-fallback",
        storyPoints: points,
        priority: isUrgent ? "URGENT" : isBug ? "HIGH" : "MEDIUM",
        labels: isBug ? ["Bug", "QA"] : ["Feature", "Frontend"],
        rationale:
          "Ước lượng dựa trên loại công việc, độ dài mô tả và từ khóa độ ưu tiên (Chế độ Demo Fallback).",
        similarTasks,
      };
    };

    if (!hasGeminiApiKey()) {
      logEvent("warn", {
        event: "ai_fallback_triggered",
        requestId,
        route: "/api/ai/task-assist",
        mode,
        reason: "missing_api_key",
        statusClass: "2xx",
        durationMs: Math.round(performance.now() - startedAt),
      });
      return NextResponse.json(buildFallback(), {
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
      if (mode === "improve_description") {
        const { output } = await generateText({
          model: getGeminiModel(),
          output: Output.object({ schema: improveDescriptionSchema }),
          prompt: `Bạn là Product Manager & Tech Lead. ${getAiLanguageInstruction(locale)} Hãy viết lại/nâng cấp mô tả công việc sau theo định dạng Markdown sắc nét gồm 3 phần (User Story, Acceptance Criteria dạng checklist - [ ], Technical Notes):

Dự án: ${task.project.name}
Loại: ${currentType}
Tiêu đề: ${currentTitle}
Mô tả hiện tại: ${currentDesc || "(Chưa có)"}`,
        });

        const aiDur = performance.now() - aiStart;
        return NextResponse.json(
          { source: "gemini", markdown: output.markdown },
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
      }

      if (mode === "generate_subtasks") {
        const existingList =
          task.subtasks.length > 0
            ? task.subtasks.map((s) => `- ${s.title}`).join("\n")
            : "(Chưa có)";

        const { output } = await generateText({
          model: getGeminiModel(),
          output: Output.object({ schema: generateSubtasksSchema }),
          prompt: `${getAiLanguageInstruction(locale)} Hãy đề xuất 3 đến 6 bước thực hiện (subtasks) ngắn gọn, cụ thể cho công việc dưới đây. Không trùng với các subtask đã có.

Tiêu đề: ${currentTitle}
Mô tả: ${currentDesc || "(Chưa có)"}
Subtasks đã có:
${existingList}`,
        });

        const aiDur = performance.now() - aiStart;
        return NextResponse.json(
          { source: "gemini", subtasks: output.subtasks },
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
      }

      if (mode === "summarize_comments") {
        if (task.comments.length === 0) {
          return NextResponse.json(buildFallback(), {
            headers: { "x-request-id": requestId },
          });
        }

        const transcript = task.comments
          .map((c) => `- ${c.author.name}: ${c.content}`)
          .join("\n");

        const { output } = await generateText({
          model: getGeminiModel(),
          output: Output.object({ schema: summarizeCommentsSchema }),
          prompt: `${getAiLanguageInstruction(locale)} Hãy tóm tắt chuỗi bình luận của công việc "${task.code} - ${currentTitle}" thành 3 mục ngắn gọn: quyết định chính, điểm còn mở và hành động tiếp theo.\n\nBình luận:\n${transcript}`,
        });

        const aiDur = performance.now() - aiStart;
        return NextResponse.json(
          { source: "gemini", ...output },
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
      }

      // estimate_and_triage
      const { output } = await generateText({
        model: getGeminiModel(),
        output: Output.object({ schema: estimateTriageSchema }),
        prompt: `Bạn là Tech Lead Agile. ${getAiLanguageInstruction(locale)} Hãy ước lượng Story Points (thang Fibonacci: 1, 2, 3, 5, 8, 13), mức độ ưu tiên (URGENT, HIGH, MEDIUM, LOW) và 1-3 nhãn phân loại cho công việc sau.

Dự án: ${task.project.name}
Loại: ${currentType}
Tiêu đề: ${currentTitle}
Mô tả: ${currentDesc || "(Chưa có)"}`,
      });

      const aiDur = performance.now() - aiStart;
      logEvent("info", {
        event: "ai_request_completed",
        requestId,
        route: "/api/ai/task-assist",
        mode,
        statusClass: "2xx",
        durationMs: Math.round(performance.now() - startedAt),
      });

      return NextResponse.json(
        { source: "gemini", ...output, similarTasks },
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
          route: "/api/ai/task-assist",
          mode,
          reason: "quota_or_key_error",
          statusClass: "2xx",
          durationMs: Math.round(performance.now() - startedAt),
        });
        return NextResponse.json(buildFallback(), {
          headers: { "x-request-id": requestId },
        });
      }
      throw aiErr;
    }
  } catch (error) {
    logEvent("error", {
      event: "ai_request_failed",
      requestId,
      route: "/api/ai/task-assist",
      statusClass: "5xx",
      durationMs: Math.round(performance.now() - startedAt),
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Không thể chạy trợ lý AI cho công việc này lúc này" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
