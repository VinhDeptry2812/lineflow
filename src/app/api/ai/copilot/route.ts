import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { getGeminiModel, hasGeminiApiKey, isAiQuotaOrKeyError, normalizeVietnameseText } from "@/lib/ai";
import { buildServerTimingHeader, getOrCreateRequestId, logEvent } from "@/lib/logger";
import { getAiLanguageInstruction, resolveRequestLocale } from "@/lib/i18n/server-locale";

// Trích xuất nội dung văn bản từ một UIMessage của AI SDK v6
function extractTextFromUIMessage(msg: UIMessage | undefined): string {
  if (!msg || !Array.isArray(msg.parts)) return "";
  return msg.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
}

// Tạo phản hồi Fallback dựa trên dữ liệu thực tế từ PostgreSQL khi thiếu key hoặc chạm quota 429
async function buildFallbackCopilotReply(
  projectId: string,
  projectName: string,
  userPrompt: string
): Promise<string> {
  const [tasks, members] = await Promise.all([
    prisma.task.findMany({
      where: { projectId, deletedAt: null },
      include: { assignee: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    prisma.project
      .findUnique({
        where: { id: projectId },
        select: {
          workspace: {
            select: {
              members: {
                include: { user: { select: { id: true, name: true } } },
              },
            },
          },
        },
      })
      .then((p) => p?.workspace.members ?? []),
  ]);

  const now = new Date();
  const normalized = normalizeVietnameseText(userPrompt);
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "DONE").length;
  const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const overdue = tasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "DONE"
  );
  const urgent = tasks.filter((t) => t.priority === "URGENT" && t.status !== "DONE");

  if (normalized.includes("qua tai") || normalized.includes("workload") || normalized.includes("thanh vien") || normalized.includes("ai dang")) {
    const rows = members.map((m) => {
      const openTasks = tasks.filter((t) => t.assigneeId === m.user.id && t.status !== "DONE");
      const pts = openTasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
      return { name: m.user.name, open: openTasks.length, pts };
    }).sort((a, b) => b.open - a.open);

    const lines = rows.map((r) => `- **${r.name}**: ${r.open} công việc đang mở (${r.pts} SP)`);
    return [
      `📊 **Tải công việc thành viên — ${projectName}** *(Chế độ Demo Fallback)*:`,
      ...lines,
      rows[0] && rows[0].open > 0
        ? `\n💡 **Nhận xét:** **${rows[0].name}** đang phụ trách nhiều việc nhất (${rows[0].open} task). Bạn có thể cân nhắc chia bớt việc sang thành viên ít tải hơn.`
        : `\n✅ Hiện không có thành viên nào bị quá tải.`,
    ].join("\n");
  }

  if (normalized.includes("tre han") || normalized.includes("qua han") || normalized.includes("khan cap") || normalized.includes("urgent")) {
    const overdueLines = overdue.slice(0, 6).map((t) => `- \`${t.code}\` **${t.title}** (${t.assignee?.name ?? "Chưa giao"})`);
    const urgentLines = urgent.slice(0, 6).map((t) => `- \`${t.code}\` **${t.title}** — trạng thái *${t.status}*`);
    return [
      `⚠️ **Công việc quá hạn & khẩn cấp — ${projectName}** *(Chế độ Demo Fallback)*:`,
      overdueLines.length > 0 ? `\n**Quá hạn (${overdue.length}):**\n${overdueLines.join("\n")}` : `\n✅ Không có công việc nào bị quá hạn.`,
      urgentLines.length > 0 ? `\n**Mức Khẩn cấp chưa xong (${urgent.length}):**\n${urgentLines.join("\n")}` : `\n✅ Không có công việc Khẩn cấp nào đang tồn đọng.`,
    ].join("\n");
  }

  const rate = total > 0 ? Math.round((done / total) * 100) : 0;
  return [
    `✨ **Tổng quan nhanh dự án ${projectName}** *(Chế độ Demo Fallback)*:`,
    `- Hoàn thành: **${done}/${total} công việc (${rate}%)**, đang thực hiện **${inProgress}** việc.`,
    `- Quá hạn: **${overdue.length}** việc | Khẩn cấp chưa xong: **${urgent.length}** việc.`,
    `\n💡 *Mẹo:* Khi cấu hình \`GOOGLE_GENERATIVE_AI_API_KEY\` còn hạn mức, bạn có thể ra lệnh trực tiếp như *"Tạo task sửa lỗi responsive mức High"* hoặc *"Chuyển LF-1 sang Done"* để AI thực thi tự động.`,
  ].join("\n");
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

// Endpoint Streaming Chat Agent (AI Copilot) hỗ trợ Tool Calling + Dual Mode + Lưu PostgreSQL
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
        { error: "Bạn đang gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ít phút." },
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
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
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
    const lastUserMessage = [...uiMessages].reverse().find((m) => m.role === "user");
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
        lastUserText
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

    // Khai báo 6 tool chuẩn AI SDK v6 (inputSchema)
    const copilotTools = {
      listProjectTasks: tool({
        description:
          "Liệt kê hoặc tìm kiếm các công việc trong dự án theo trạng thái, mức ưu tiên, quá hạn, người phụ trách hoặc từ khóa.",
        inputSchema: z.object({
          status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "DONE"]).optional(),
          priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).optional(),
          overdueOnly: z.boolean().optional(),
          assigneeName: z.string().optional(),
          keyword: z.string().optional(),
          limit: z.number().int().min(1).max(30).default(15),
        }),
        execute: async ({ status, priority, overdueOnly, assigneeName, keyword, limit }) => {
          const allTasks = await prisma.task.findMany({
            where: {
              projectId: project.id,
              deletedAt: null,
              ...(status ? { status } : {}),
              ...(priority ? { priority } : {}),
            },
            include: {
              assignee: { select: { id: true, name: true } },
              sprint: { select: { name: true, status: true } },
            },
            orderBy: { updatedAt: "desc" },
            take: 150,
          });

          const now = new Date();
          let filtered = allTasks;
          if (overdueOnly) {
            filtered = filtered.filter(
              (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "DONE"
            );
          }
          if (assigneeName) {
            const needle = normalizeVietnameseText(assigneeName);
            filtered = filtered.filter(
              (t) => t.assignee && normalizeVietnameseText(t.assignee.name).includes(needle)
            );
          }
          if (keyword) {
            const needle = normalizeVietnameseText(keyword);
            filtered = filtered.filter(
              (t) =>
                normalizeVietnameseText(t.title).includes(needle) ||
                t.code.toLowerCase().includes(needle)
            );
          }

          return {
            totalMatched: filtered.length,
            tasks: filtered.slice(0, limit).map((t) => ({
              id: t.id,
              code: t.code,
              title: t.title,
              status: t.status,
              priority: t.priority,
              storyPoints: t.storyPoints,
              assignee: t.assignee?.name ?? "Chưa giao",
              dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
              sprint: t.sprint?.name ?? null,
            })),
          };
        },
      }),

      getProjectOverview: tool({
        description:
          "Lấy thống kê tổng quan tiến độ dự án, số lượng task theo trạng thái, Sprint đang chạy, số task quá hạn và khẩn cấp.",
        inputSchema: z.object({}),
        execute: async () => {
          const [tasks, activeSprint] = await Promise.all([
            prisma.task.findMany({
              where: { projectId: project.id, deletedAt: null },
              select: { status: true, priority: true, dueDate: true, storyPoints: true },
            }),
            prisma.sprint.findFirst({
              where: { projectId: project.id, status: "ACTIVE" },
              select: { name: true, goal: true, startDate: true, endDate: true },
            }),
          ]);

          const now = new Date();
          const byStatus = {
            BACKLOG: tasks.filter((t) => t.status === "BACKLOG").length,
            TODO: tasks.filter((t) => t.status === "TODO").length,
            IN_PROGRESS: tasks.filter((t) => t.status === "IN_PROGRESS").length,
            DONE: tasks.filter((t) => t.status === "DONE").length,
          };
          const overdueCount = tasks.filter(
            (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "DONE"
          ).length;
          const urgentOpenCount = tasks.filter(
            (t) => t.priority === "URGENT" && t.status !== "DONE"
          ).length;

          return {
            projectName: project.name,
            totalTasks: tasks.length,
            completionPercent:
              tasks.length > 0 ? Math.round((byStatus.DONE / tasks.length) * 100) : 0,
            byStatus,
            overdueCount,
            urgentOpenCount,
            activeSprint: activeSprint
              ? {
                  name: activeSprint.name,
                  goal: activeSprint.goal,
                  endDate: activeSprint.endDate?.toISOString().slice(0, 10) ?? null,
                }
              : null,
          };
        },
      }),

      getMemberWorkload: tool({
        description:
          "Xem khối lượng công việc (số task chưa xong, tổng Story Points) của từng thành viên trong Workspace để phát hiện quá tải.",
        inputSchema: z.object({}),
        execute: async () => {
          const openTasks = await prisma.task.findMany({
            where: { projectId: project.id, deletedAt: null, status: { not: "DONE" } },
            select: { assigneeId: true, storyPoints: true, priority: true },
          });

          const workload = workspaceMembers.map((m) => {
            const mine = openTasks.filter((t) => t.assigneeId === m.id);
            return {
              userId: m.id,
              name: m.name,
              role: m.role,
              openTasks: mine.length,
              totalStoryPoints: mine.reduce((acc, t) => acc + (t.storyPoints ?? 0), 0),
              urgentTasks: mine.filter((t) => t.priority === "URGENT").length,
            };
          });

          const unassigned = openTasks.filter((t) => !t.assigneeId).length;
          return { workload, unassignedTasks: unassigned };
        },
      }),

      createTask: tool({
        description:
          "Tạo một công việc mới trong dự án hiện tại. Luôn điền tiêu đề rõ ràng bằng tiếng Việt.",
        inputSchema: z.object({
          title: z.string().min(2).max(200),
          description: z.string().max(2000).optional(),
          priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
          status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "DONE"]).default("TODO"),
          storyPoints: z.number().int().min(1).max(13).optional(),
          labels: z.array(z.string()).max(4).optional(),
          assigneeName: z.string().optional(),
        }),
        execute: async (input) => {
          if (!userCanEdit) {
            return {
              blocked: true,
              error: "Vai trò Viewer chỉ có quyền xem, không thể tạo công việc mới.",
            };
          }

          let matchedMember = null;
          if (input.assigneeName) {
            const needle = normalizeVietnameseText(input.assigneeName);
            matchedMember =
              workspaceMembers.find(
                (m) =>
                  normalizeVietnameseText(m.name).includes(needle) ||
                  m.email.toLowerCase().includes(needle)
              ) ?? null;
          }

          const payload = {
            title: input.title.trim(),
            description: input.description?.trim(),
            priority: input.priority,
            status: input.status,
            storyPoints: input.storyPoints,
            labels: input.labels ?? [],
            assigneeId: matchedMember?.id,
          };

          // Chế độ Hỏi xác nhận trước (Human-in-the-loop)
          if (requireConfirmation) {
            return {
              requiresConfirmation: true,
              action: "createTask" as const,
              summary: `Tạo công việc "${payload.title}" (${payload.priority})`,
              assigneeName: matchedMember?.name ?? null,
              payload,
            };
          }

          // Chế độ Tự động thực thi trực tiếp
          const created = await prisma.$transaction(async (tx) => {
            const updatedProject = await tx.project.update({
              where: { id: project.id },
              data: { taskSequence: { increment: 1 } },
              select: { taskSequence: true, key: true },
            });
            const code = `${updatedProject.key}-${updatedProject.taskSequence}`;
            const task = await tx.task.create({
              data: {
                code,
                title: payload.title,
                description: payload.description || null,
                priority: payload.priority,
                status: payload.status,
                storyPoints: payload.storyPoints ?? null,
                labels: payload.labels,
                projectId: project.id,
                creatorId: userId,
                assigneeId: matchedMember?.id ?? null,
              },
              select: {
                id: true,
                code: true,
                title: true,
                status: true,
                priority: true,
                assignee: { select: { id: true, name: true } },
              },
            });
            await tx.activityLog.create({
              data: {
                action: "TASK_CREATED",
                detail: `AI Copilot đã tạo công việc ${code}: "${task.title}"`,
                taskId: task.id,
                actorId: userId,
              },
            });
            return task;
          });

          return {
            executed: true,
            action: "createTask" as const,
            message: `Đã tạo công việc ${created.code}: ${created.title}`,
            task: created,
          };
        },
      }),

      updateTaskStatus: tool({
        description:
          "Cập nhật trạng thái của một công việc theo mã (ví dụ LF-12) sang BACKLOG, TODO, IN_PROGRESS hoặc DONE.",
        inputSchema: z.object({
          taskCode: z.string().describe("Mã công việc, ví dụ: LF-12"),
          status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "DONE"]),
        }),
        execute: async ({ taskCode, status }) => {
          if (!userCanEdit) {
            return {
              blocked: true,
              error: "Vai trò Viewer chỉ có quyền xem, không thể đổi trạng thái công việc.",
            };
          }

          const normalizedCode = taskCode.trim().toUpperCase();
          const target = await prisma.task.findFirst({
            where: { projectId: project.id, code: normalizedCode },
            select: { id: true, code: true, title: true, status: true },
          });

          if (!target) {
            return {
              blocked: true,
              error: `Không tìm thấy công việc ${normalizedCode} trong dự án ${project.name}.`,
            };
          }

          if (requireConfirmation) {
            return {
              requiresConfirmation: true,
              action: "updateTaskStatus" as const,
              summary: `Chuyển ${target.code} ("${target.title}") từ ${target.status} → ${status}`,
              payload: { taskCode: target.code, status },
            };
          }

          const updated = await prisma.task.update({
            where: { id: target.id },
            data: { status },
            select: {
              id: true,
              code: true,
              title: true,
              status: true,
              priority: true,
              assignee: { select: { id: true, name: true } },
            },
          });

          await prisma.activityLog.create({
            data: {
              action: "STATUS_CHANGED",
              detail: `AI Copilot chuyển ${updated.code} sang ${status}`,
              taskId: updated.id,
              actorId: userId,
            },
          });

          return {
            executed: true,
            action: "updateTaskStatus" as const,
            message: `Đã chuyển ${updated.code} sang ${status}`,
            task: updated,
          };
        },
      }),

      assignTask: tool({
        description:
          "Gán người phụ trách cho một công việc theo mã task và tên thành viên (hoặc bỏ gán nếu assigneeName rỗng).",
        inputSchema: z.object({
          taskCode: z.string().describe("Mã công việc, ví dụ: LF-12"),
          assigneeName: z
            .string()
            .optional()
            .describe("Tên hoặc email thành viên. Để trống để bỏ phân công."),
        }),
        execute: async ({ taskCode, assigneeName }) => {
          if (!userCanEdit) {
            return {
              blocked: true,
              error: "Vai trò Viewer chỉ có quyền xem, không thể phân công công việc.",
            };
          }

          const normalizedCode = taskCode.trim().toUpperCase();
          const target = await prisma.task.findFirst({
            where: { projectId: project.id, code: normalizedCode },
            select: { id: true, code: true, title: true },
          });

          if (!target) {
            return {
              blocked: true,
              error: `Không tìm thấy công việc ${normalizedCode} trong dự án ${project.name}.`,
            };
          }

          let matchedMember = null;
          if (assigneeName && assigneeName.trim()) {
            const needle = normalizeVietnameseText(assigneeName);
            matchedMember =
              workspaceMembers.find(
                (m) =>
                  normalizeVietnameseText(m.name).includes(needle) ||
                  m.email.toLowerCase().includes(needle)
              ) ?? null;

            if (!matchedMember) {
              return {
                blocked: true,
                error: `Không tìm thấy thành viên "${assigneeName}" trong Workspace. Thành viên hiện có: ${workspaceMembers.map((m) => m.name).join(", ")}.`,
              };
            }
          }

          if (requireConfirmation) {
            return {
              requiresConfirmation: true,
              action: "assignTask" as const,
              summary: `Gán ${target.code} ("${target.title}") cho ${matchedMember?.name ?? "Chưa giao"}`,
              assigneeName: matchedMember?.name ?? "Chưa giao",
              payload: {
                taskCode: target.code,
                assigneeId: matchedMember?.id ?? null,
              },
            };
          }

          const updated = await prisma.task.update({
            where: { id: target.id },
            data: { assigneeId: matchedMember?.id ?? null },
            select: {
              id: true,
              code: true,
              title: true,
              status: true,
              priority: true,
              assignee: { select: { id: true, name: true } },
            },
          });

          await prisma.activityLog.create({
            data: {
              action: "ASSIGNEE_CHANGED",
              detail: `AI Copilot gán ${updated.code} cho ${updated.assignee?.name ?? "Chưa giao"}`,
              taskId: updated.id,
              actorId: userId,
            },
          });

          return {
            executed: true,
            action: "assignTask" as const,
            message: `Đã gán ${updated.code} cho ${updated.assignee?.name ?? "Chưa giao"}`,
            task: updated,
          };
        },
      }),
    };

    const modelMessages = await convertToModelMessages(uiMessages.slice(-16));

    const result = streamText({
      model: getGeminiModel(),
      system: `Bạn là LineFlow AI Copilot — trợ lý quản lý dự án thông minh cho dự án "${project.name}" (mã tiền tố: ${project.key}).
Thành viên trong Workspace: ${workspaceMembers.map((m) => `${m.name} (${m.role})`).join(", ")}.
Vai trò của người dùng hiện tại: ${role}. Chế độ ghi hiện tại: ${requireConfirmation ? "Hỏi xác nhận trước khi ghi" : "Tự động thực thi"}.

Nguyên tắc:
- ${getAiLanguageInstruction(locale)}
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
        "⚠️ **Hệ thống Gemini đang chạm giới hạn tốc độ (429).** Vui lòng thử lại sau ít giây hoặc dùng bộ lọc trực tiếp trên Board nhé!",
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
      { error: "Không thể kết nối tới LineFlow AI Copilot lúc này" },
      { status: 500, headers: { "x-request-id": requestId } }
    );
  }
}
