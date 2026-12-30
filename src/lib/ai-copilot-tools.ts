import { tool } from "ai";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeVietnameseText } from "@/lib/ai";
import {
  isCompletedStatus,
  isStartedStatus,
  ProjectStatusConfig,
} from "@/lib/project-schema";
import { ProjectWorkflowConfig } from "@/lib/workflow";
import {
  allocateAtomicTaskCodes,
  buildUnblockNotificationRows,
  computeStatusTransitionTimestamps,
  evaluateTaskDoneGuard,
} from "@/lib/services/task-mutation.service";

export interface CopilotMemberInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface CopilotToolsContext {
  project: {
    id: string;
    name: string;
    key: string;
    workspaceId: string;
  };
  projectStatuses: ProjectStatusConfig[];
  workflowConfig: ProjectWorkflowConfig;
  workspaceMembers: CopilotMemberInfo[];
  userId: string;
  userCanEdit: boolean;
  requireConfirmation: boolean;
}

// Khớp trạng thái người dùng/AI truyền vào với danh sách Custom Statuses của dự án
export function resolveProjectStatusId(
  rawStatus: string | undefined,
  projectStatuses: ProjectStatusConfig[]
): string | null {
  if (!rawStatus?.trim()) return null;
  const trimmed = rawStatus.trim();
  const upper = trimmed.toUpperCase();
  const direct = projectStatuses.find((s) => s.id === upper);
  if (direct) return direct.id;

  const normalizedNeedle = normalizeVietnameseText(trimmed);
  const byLabel = projectStatuses.find(
    (s) => normalizeVietnameseText(s.label) === normalizedNeedle
  );
  return byLabel ? byLabel.id : null;
}

// Tạo phản hồi Fallback dựa trên dữ liệu thực tế từ PostgreSQL (hỗ trợ Custom Statuses)
export async function buildFallbackCopilotReply(
  projectId: string,
  projectName: string,
  userPrompt: string,
  projectStatuses: ProjectStatusConfig[]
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
  const done = tasks.filter((t) =>
    isCompletedStatus(t.status, projectStatuses)
  ).length;
  const inProgress = tasks.filter((t) =>
    isStartedStatus(t.status, projectStatuses)
  ).length;
  const overdue = tasks.filter(
    (t) =>
      t.dueDate &&
      new Date(t.dueDate) < now &&
      !isCompletedStatus(t.status, projectStatuses)
  );
  const urgent = tasks.filter(
    (t) =>
      t.priority === "URGENT" && !isCompletedStatus(t.status, projectStatuses)
  );

  if (
    normalized.includes("qua tai") ||
    normalized.includes("workload") ||
    normalized.includes("thanh vien") ||
    normalized.includes("ai dang")
  ) {
    const rows = members
      .map((m) => {
        const openTasks = tasks.filter(
          (t) =>
            t.assigneeId === m.user.id &&
            !isCompletedStatus(t.status, projectStatuses)
        );
        const pts = openTasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
        return { name: m.user.name, open: openTasks.length, pts };
      })
      .sort((a, b) => b.open - a.open);

    const lines = rows.map(
      (r) => `- **${r.name}**: ${r.open} công việc đang mở (${r.pts} SP)`
    );
    return [
      `Tải công việc thành viên — **${projectName}** *(Chế độ Demo Fallback)*:`,
      ...lines,
      rows[0] && rows[0].open > 0
        ? `\n**Nhận xét:** **${rows[0].name}** đang phụ trách nhiều việc nhất (${rows[0].open} task). Bạn có thể cân nhắc chia bớt việc sang thành viên ít tải hơn.`
        : `\nHiện không có thành viên nào bị quá tải.`,
    ].join("\n");
  }

  if (
    normalized.includes("tre han") ||
    normalized.includes("qua han") ||
    normalized.includes("khan cap") ||
    normalized.includes("urgent")
  ) {
    const overdueLines = overdue
      .slice(0, 6)
      .map(
        (t) =>
          `- \`${t.code}\` **${t.title}** (${t.assignee?.name ?? "Chưa giao"})`
      );
    const urgentLines = urgent
      .slice(0, 6)
      .map((t) => `- \`${t.code}\` **${t.title}** — trạng thái *${t.status}*`);
    return [
      `Công việc quá hạn & khẩn cấp — **${projectName}** *(Chế độ Demo Fallback)*:`,
      overdueLines.length > 0
        ? `\n**Quá hạn (${overdue.length}):**\n${overdueLines.join("\n")}`
        : `\nKhông có công việc nào bị quá hạn.`,
      urgentLines.length > 0
        ? `\n**Mức Khẩn cấp chưa xong (${urgent.length}):**\n${urgentLines.join("\n")}`
        : `\nKhông có công việc Khẩn cấp nào đang tồn đọng.`,
    ].join("\n");
  }

  const rate = total > 0 ? Math.round((done / total) * 100) : 0;
  return [
    `Tổng quan nhanh dự án **${projectName}** *(Chế độ Demo Fallback)*:`,
    `- Hoàn thành: **${done}/${total} công việc (${rate}%)**, đang thực hiện **${inProgress}** việc.`,
    `- Quá hạn: **${overdue.length}** việc | Khẩn cấp chưa xong: **${urgent.length}** việc.`,
    `\n*Mẹo:* Khi cấu hình \`GOOGLE_GENERATIVE_AI_API_KEY\` còn hạn mức, bạn có thể ra lệnh trực tiếp như *"Tạo task sửa lỗi responsive mức High"* hoặc *"Chuyển LF-1 sang Done"* để AI thực thi tự động.`,
  ].join("\n");
}

// Khởi tạo bộ 6 công cụ chuẩn AI SDK v6 cho LineFlow AI Copilot (hỗ trợ Custom Statuses & Workflow Guards)
export function createCopilotTools(ctx: CopilotToolsContext) {
  const {
    project,
    projectStatuses,
    workflowConfig,
    workspaceMembers,
    userId,
    userCanEdit,
    requireConfirmation,
  } = ctx;

  const validStatusListText = projectStatuses
    .map((s) => `${s.id} (${s.label})`)
    .join(", ");
  const defaultTodoStatus =
    projectStatuses.find((s) => s.category === "UNSTARTED")?.id ??
    projectStatuses[0]?.id ??
    "TODO";

  return {
    listProjectTasks: tool({
      description: `Liệt kê hoặc tìm kiếm các công việc trong dự án theo trạng thái (${validStatusListText}), mức ưu tiên, quá hạn, người phụ trách hoặc từ khóa.`,
      inputSchema: z.object({
        status: z.string().trim().min(1).max(32).optional(),
        priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).optional(),
        overdueOnly: z.boolean().optional(),
        assigneeName: z.string().optional(),
        keyword: z.string().optional(),
        limit: z.number().int().min(1).max(30).default(15),
      }),
      execute: async ({
        status,
        priority,
        overdueOnly,
        assigneeName,
        keyword,
        limit,
      }) => {
        const resolvedStatus = status
          ? resolveProjectStatusId(status, projectStatuses) ?? status.toUpperCase()
          : undefined;

        const allTasks = await prisma.task.findMany({
          where: {
            projectId: project.id,
            deletedAt: null,
            ...(resolvedStatus ? { status: resolvedStatus } : {}),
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
            (t) =>
              t.dueDate &&
              new Date(t.dueDate) < now &&
              !isCompletedStatus(t.status, projectStatuses)
          );
        }
        if (assigneeName) {
          const needle = normalizeVietnameseText(assigneeName);
          filtered = filtered.filter(
            (t) =>
              t.assignee &&
              normalizeVietnameseText(t.assignee.name).includes(needle)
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
        "Lấy thống kê tổng quan tiến độ dự án, số lượng task theo các cột trạng thái tùy biến, Sprint đang chạy, số task quá hạn và khẩn cấp.",
      inputSchema: z.object({}),
      execute: async () => {
        const [tasks, activeSprint] = await Promise.all([
          prisma.task.findMany({
            where: { projectId: project.id, deletedAt: null },
            select: {
              status: true,
              priority: true,
              dueDate: true,
              storyPoints: true,
            },
          }),
          prisma.sprint.findFirst({
            where: { projectId: project.id, status: "ACTIVE" },
            select: { name: true, goal: true, startDate: true, endDate: true },
          }),
        ]);

        const now = new Date();
        const byStatus: Record<string, number> = {};
        for (const st of projectStatuses) {
          byStatus[st.id] = 0;
        }
        let completedCount = 0;
        for (const t of tasks) {
          byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
          if (isCompletedStatus(t.status, projectStatuses)) {
            completedCount += 1;
          }
        }

        const overdueCount = tasks.filter(
          (t) =>
            t.dueDate &&
            new Date(t.dueDate) < now &&
            !isCompletedStatus(t.status, projectStatuses)
        ).length;
        const urgentOpenCount = tasks.filter(
          (t) =>
            t.priority === "URGENT" &&
            !isCompletedStatus(t.status, projectStatuses)
        ).length;

        return {
          projectName: project.name,
          totalTasks: tasks.length,
          completedTasks: completedCount,
          completionPercent:
            tasks.length > 0
              ? Math.round((completedCount / tasks.length) * 100)
              : 0,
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
        "Xem khối lượng công việc (số task chưa hoàn thành, tổng Story Points) của từng thành viên trong Workspace để phát hiện quá tải.",
      inputSchema: z.object({}),
      execute: async () => {
        const allTasks = await prisma.task.findMany({
          where: { projectId: project.id, deletedAt: null },
          select: {
            status: true,
            assigneeId: true,
            storyPoints: true,
            priority: true,
          },
        });
        const openTasks = allTasks.filter(
          (t) => !isCompletedStatus(t.status, projectStatuses)
        );

        const workload = workspaceMembers.map((m) => {
          const mine = openTasks.filter((t) => t.assigneeId === m.id);
          return {
            userId: m.id,
            name: m.name,
            role: m.role,
            openTasks: mine.length,
            totalStoryPoints: mine.reduce(
              (acc, t) => acc + (t.storyPoints ?? 0),
              0
            ),
            urgentTasks: mine.filter((t) => t.priority === "URGENT").length,
          };
        });

        const unassigned = openTasks.filter((t) => !t.assigneeId).length;
        return { workload, unassignedTasks: unassigned };
      },
    }),

    createTask: tool({
      description: `Tạo một công việc mới trong dự án hiện tại. Trạng thái hợp lệ: ${validStatusListText}.`,
      inputSchema: z.object({
        title: z.string().min(2).max(200),
        description: z.string().max(2000).optional(),
        priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
        status: z.string().trim().min(1).max(32).optional(),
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

        const resolvedStatus = input.status
          ? resolveProjectStatusId(input.status, projectStatuses)
          : defaultTodoStatus;
        if (!resolvedStatus) {
          return {
            blocked: true,
            error: `Trạng thái "${input.status}" không tồn tại trong dự án. Các trạng thái hợp lệ: ${validStatusListText}.`,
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
          status: resolvedStatus,
          storyPoints: input.storyPoints,
          labels: input.labels ?? [],
          assigneeId: matchedMember?.id,
        };

        if (requireConfirmation) {
          return {
            requiresConfirmation: true,
            action: "createTask" as const,
            summary: `Tạo công việc "${payload.title}" (${payload.priority} · ${payload.status})`,
            assigneeName: matchedMember?.name ?? null,
            payload,
          };
        }

        const now = new Date();
        const isDone = isCompletedStatus(resolvedStatus, projectStatuses);
        const isStarted = isStartedStatus(resolvedStatus, projectStatuses);

        const created = await prisma.$transaction(async (tx) => {
          const { codes } = await allocateAtomicTaskCodes(tx, project.id, 1);
          const code = codes[0];
          const task = await tx.task.create({
            data: {
              code,
              title: payload.title,
              description: payload.description || null,
              priority: payload.priority,
              status: payload.status,
              storyPoints: payload.storyPoints ?? null,
              labels: payload.labels,
              startedAt: isStarted || isDone ? now : null,
              completedAt: isDone ? now : null,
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
      description: `Cập nhật trạng thái của một công việc theo mã (ví dụ LF-12) sang một trong các cột hợp lệ của dự án: ${validStatusListText}.`,
      inputSchema: z.object({
        taskCode: z.string().describe("Mã công việc, ví dụ: LF-12"),
        status: z.string().trim().min(1).max(32),
      }),
      execute: async ({ taskCode, status }) => {
        if (!userCanEdit) {
          return {
            blocked: true,
            error:
              "Vai trò Viewer chỉ có quyền xem, không thể đổi trạng thái công việc.",
          };
        }

        const resolvedStatus = resolveProjectStatusId(status, projectStatuses);
        if (!resolvedStatus) {
          return {
            blocked: true,
            error: `Trạng thái "${status}" không thuộc cấu hình dự án. Các cột hiện có: ${validStatusListText}.`,
          };
        }

        const normalizedCode = taskCode.trim().toUpperCase();
        const target = await prisma.task.findFirst({
          where: {
            projectId: project.id,
            code: normalizedCode,
            deletedAt: null,
          },
          select: {
            id: true,
            code: true,
            title: true,
            status: true,
            startedAt: true,
            subtasks: { select: { completed: true } },
            incomingLinks: {
              include: {
                sourceTask: {
                  select: {
                    id: true,
                    code: true,
                    title: true,
                    status: true,
                    assigneeId: true,
                  },
                },
              },
            },
            outgoingLinks: {
              include: {
                targetTask: {
                  select: {
                    id: true,
                    code: true,
                    title: true,
                    status: true,
                    assigneeId: true,
                  },
                },
              },
            },
          },
        });

        if (!target) {
          return {
            blocked: true,
            error: `Không tìm thấy công việc ${normalizedCode} đang hoạt động trong dự án ${project.name}.`,
          };
        }

        // Kiểm tra Workflow Transition Guard trước cả khi đề xuất hoặc tự động thực thi
        const guard = evaluateTaskDoneGuard({
          workflowConfig,
          projectStatuses,
          prevStatus: target.status,
          nextStatus: resolvedStatus,
          incomingLinks: target.incomingLinks,
          outgoingLinks: target.outgoingLinks,
          subtasks: target.subtasks,
        });
        if (!guard.allowed) {
          return {
            blocked: true,
            error: `Không thể chuyển ${target.code} sang ${resolvedStatus}: ${guard.reasons.join(" ")}`,
          };
        }

        if (requireConfirmation) {
          return {
            requiresConfirmation: true,
            action: "updateTaskStatus" as const,
            summary: `Chuyển ${target.code} ("${target.title}") từ ${target.status} → ${resolvedStatus}`,
            payload: { taskCode: target.code, status: resolvedStatus },
          };
        }

        const timestamps = computeStatusTransitionTimestamps({
          prevStatus: target.status,
          nextStatus: resolvedStatus,
          prevStartedAt: target.startedAt,
          projectStatuses,
        });

        const updated = await prisma.task.update({
          where: { id: target.id },
          data: {
            status: resolvedStatus,
            startedAt: timestamps.startedAt,
            completedAt: timestamps.completedAt,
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

        await prisma.activityLog.create({
          data: {
            action: "STATUS_CHANGED",
            detail: `AI Copilot chuyển ${updated.code} sang ${resolvedStatus}`,
            taskId: updated.id,
            actorId: userId,
          },
        });

        if (timestamps.targetIsCompleted && !timestamps.existingIsCompleted) {
          const unblockRows = buildUnblockNotificationRows({
            actorId: userId,
            completedTask: {
              id: updated.id,
              code: updated.code,
              title: updated.title,
            },
            outgoingLinks: target.outgoingLinks,
            incomingLinks: target.incomingLinks,
            projectStatuses,
            workflowConfig,
          });
          if (unblockRows.length > 0) {
            await prisma.notification.createMany({ data: unblockRows });
          }
        }

        return {
          executed: true,
          action: "updateTaskStatus" as const,
          message: `Đã chuyển ${updated.code} sang ${resolvedStatus}`,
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
            error:
              "Vai trò Viewer chỉ có quyền xem, không thể phân công công việc.",
          };
        }

        const normalizedCode = taskCode.trim().toUpperCase();
        const target = await prisma.task.findFirst({
          where: {
            projectId: project.id,
            code: normalizedCode,
            deletedAt: null,
          },
          select: { id: true, code: true, title: true },
        });

        if (!target) {
          return {
            blocked: true,
            error: `Không tìm thấy công việc ${normalizedCode} đang hoạt động trong dự án ${project.name}.`,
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
}
