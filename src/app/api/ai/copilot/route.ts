import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { getGeminiModel, hasGeminiApiKey, isAiQuotaOrKeyError } from "@/lib/ai";
import {
  buildServerTimingHeader,
  getOrCreateRequestId,
  logEvent,
} from "@/lib/logger";
import {
  getAiLanguageInstruction,
  resolveRequestLocale,
} from "@/lib/i18n/server-locale";
import { parseProjectStatuses } from "@/lib/project-schema";
import { parseWorkflowConfig } from "@/lib/workflow";
import {
  buildFallbackCopilotReply,
  createCopilotTools,
} from "@/lib/ai-copilot-tools";

// Trích xuất nội dung văn bản từ một UIMessage của AI SDK v6
function extractTextFromUIMessage(msg: UIMessage | undefined): string {
  if (!msg || !Array.isArray(msg.parts)) return "";
  return msg.parts
    .filter(
      (p): p is { type: "text"; text: string } =>
        p.type === "text" && typeof p.text === "string"
    )
    .map((p) => p.text)
    .join("")
    .trim();
}

// Tạo UIMessageStreamResponse cho văn bản fallback tương thích 100% với useChat v6
function streamFallbackTextResponse(
  text: string,
  headers: Record<string, string>
) {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      const id = `fallback-${crypto.randomUUID()}`;
      writer.write({ type: "text-start", id });
      writer.write({ type: "text-delta", id, delta: text });
      writer.write({ type: "text-end", id });
    },
  });

  return createUIMessageStreamResponse({
    stream,
    headers,
  });
}

// Endpoint Streaming Chat Agent (AI Copilot) hỗ trợ Tool Calling + Custom Status + Dual Mode + Lưu PostgreSQL
export async function POST(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    // Giới hạn tần suất gọi Copilot (30 lượt / 10 phút / người dùng)
    const rate = checkRateLimit(`ai:copilot:${userId}`, 30, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Bạn đang gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ít phút.",
        },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = (await request.json()) as {
      messages?: UIMessage[];
      projectId?: string;
      requireConfirmation?: boolean;
      locale?: "en" | "vi";
    };

    const locale = resolveRequestLocale(request, body.locale);
    const projectId = body.projectId;
    const uiMessages = Array.isArray(body.messages) ? body.messages : [];
    const requireConfirmation = body.requireConfirmation !== false;

    if (!projectId) {
      return NextResponse.json({ error: "Thiếu projectId" }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        name: true,
        key: true,
        workspaceId: true,
        customStatuses: true,
        workflowConfig: true,
        workspace: {
          select: {
            members: {
              include: { user: { select: { id: true, name: true, email: true } } },
            },
          },
        },
      },
    });

    if (!project) {
      return NextResponse.json(
        { error: "Không tìm thấy dự án" },
        { status: 404 }
      );
    }

    // Chống Cross-Tenant IDOR
    const role = await getUserWorkspaceRole(userId, project.workspaceId);
    if (!role) {
      return NextResponse.json(
        { error: "Bạn không có quyền truy cập dự án này" },
        { status: 403 }
      );
    }

    const userCanEdit = canEditTasks(role);
    const projectStatuses = parseProjectStatuses(project.customStatuses);
    const workflowConfig = parseWorkflowConfig(project.workflowConfig);
    const lastUserMessage = [...uiMessages]
      .reverse()
      .find((m) => m.role === "user");
    const lastUserText = extractTextFromUIMessage(lastUserMessage);

    if (lastUserText.length > 3000) {
      return NextResponse.json(
        { error: "Tin nhắn quá dài (tối đa 3000 ký tự)" },
        { status: 400 }
      );
    }

    // Lưu tin nhắn người dùng vào DB trước khi xử lý
    if (lastUserText) {
      await prisma.aiChatMessage.create({
        data: {
          role: "user",
          content: lastUserText,
          userId,
          projectId: project.id,
        },
      });
    }

    const workspaceMembers = project.workspace.members.map((m) => ({
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
    }));

    // Nếu chưa có API key Gemini thì chạy ngay chế độ Demo Fallback đọc từ DB thật
    if (!hasGeminiApiKey()) {
      const fallbackReply = await buildFallbackCopilotReply(
        project.id,
        project.name,
        lastUserText,
        projectStatuses
      );
      await prisma.aiChatMessage.create({
        data: {
          role: "assistant",
          content: fallbackReply,
          userId,
          projectId: project.id,
        },
      });

      logEvent("warn", {
        event: "ai_fallback_triggered",
        requestId,
        route: "/api/ai/copilot",
        reason: "missing_api_key",
        statusClass: "2xx",
        durationMs: Math.round(performance.now() - startedAt),
      });

      return streamFallbackTextResponse(fallbackReply, {
        "x-request-id": requestId,
        "X-AI-Source": "demo-fallback",
        "Server-Timing": buildServerTimingHeader([
          { name: "total", durMs: performance.now() - startedAt },
        ]),
      });
    }

    const copilotTools = createCopilotTools({
      project,
      projectStatuses,
      workflowConfig,
      workspaceMembers,
      userId,
      userCanEdit,
      requireConfirmation,
    });

    const statusCatalog = projectStatuses
      .map((s) => `${s.id} (${s.label}, nhóm ${s.category})`)
      .join(", ");

    const modelMessages = await convertToModelMessages(uiMessages.slice(-16));

    const result = streamText({
      model: getGeminiModel(),
      system: `Bạn là Lineflow Copilot — trợ lý quản lý dự án thông minh cho dự án "${project.name}" (mã tiền tố: ${project.key}).
Các cột trạng thái hợp lệ của dự án này: ${statusCatalog}.
Thành viên trong Workspace: ${workspaceMembers.map((m) => `${m.name} (${m.role})`).join(", ")}.
Vai trò của người dùng hiện tại: ${role}. Chế độ ghi hiện tại: ${requireConfirmation ? "Hỏi xác nhận trước khi ghi" : "Tự động thực thi"}.

Nguyên tắc:
- ${getAiLanguageInstruction(locale)}
- Luôn dùng đúng mã trạng thái của dự án ở danh sách trên khi gọi tool tạo hoặc cập nhật công việc.
- Luôn gọi tool để đọc dữ liệu thật trước khi trả lời các câu hỏi về tiến độ, task quá hạn hay tải công việc.
- Bạn KHÔNG có quyền xóa công việc; nếu người dùng yêu cầu xóa, giải thích rằng vì an toàn dữ liệu bạn chỉ hỗ trợ tạo/cập nhật.
- Nếu tool ghi trả về \`requiresConfirmation: true\`, hãy thông báo ngắn gọn rằng bạn đã chuẩn bị thẻ đề xuất bên dưới để người dùng bấm xác nhận.`,
      messages: modelMessages,
      tools: copilotTools,
      stopWhen: stepCountIs(5),
      onFinish: async ({ text }) => {
        if (text && text.trim()) {
          await prisma.aiChatMessage
            .create({
              data: {
                role: "assistant",
                content: text.trim(),
                userId,
                projectId: project.id,
              },
            })
            .catch(() => {});
        }
        logEvent("info", {
          event: "ai_request_completed",
          requestId,
          route: "/api/ai/copilot",
          statusClass: "2xx",
          durationMs: Math.round(performance.now() - startedAt),
        });
      },
    });

    return result.toUIMessageStreamResponse({
      headers: {
        "x-request-id": requestId,
        "X-AI-Source": "gemini",
        "Server-Timing": buildServerTimingHeader([
          { name: "total", durMs: performance.now() - startedAt },
        ]),
      },
    });
  } catch (error) {
    if (isAiQuotaOrKeyError(error)) {
      logEvent("warn", {
        event: "ai_fallback_triggered",
        requestId,
        route: "/api/ai/copilot",
        reason: "quota_or_key_error",
        statusClass: "2xx",
        durationMs: Math.round(performance.now() - startedAt),
      });
      return streamFallbackTextResponse(
        "**Hệ thống Gemini đang chạm giới hạn tốc độ (429).** Vui lòng thử lại sau ít giây hoặc dùng bộ lọc trực tiếp trên Board nhé!",
        {
          "x-request-id": requestId,
          "X-AI-Source": "demo-fallback",
        }
      );
    }

    logEvent("error", {
      event: "ai_request_failed",
      requestId,
      route: "/api/ai/copilot",
      statusClass: "5xx",
      durationMs: Math.round(performance.now() - startedAt),
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Không thể kết nối tới Lineflow Copilot lúc này" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
