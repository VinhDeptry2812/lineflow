import { NextResponse } from "next/server";
import { NotificationType, Prisma, TaskPriority } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole } from "@/lib/permissions";
import {
  isCompletedStatus,
  isStartedStatus,
  parseProjectStatuses,
} from "@/lib/project-schema";
import {
  createTasksPayloadSchema,
  formatZodError,
} from "@/lib/validators";
import {
  allocateAtomicTaskCodes,
  validateBatchTaskRelations,
} from "@/lib/services/task-mutation.service";
import { dispatchProjectIntegrationEvent } from "@/lib/integrations";

// Cấu hình include chuẩn cho danh sách Task trên Board & Backlog
const TASK_LIST_INCLUDE = {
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
      assignee: { select: { id: true, name: true, email: true, avatarUrl: true } },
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

// Lấy danh sách công việc của một Dự án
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

    const isTrash = searchParams.get("trash") === "1";
    const cursor = searchParams.get("cursor")?.trim() || undefined;
    const rawLimit = Number.parseInt(searchParams.get("limit") ?? "150", 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(300, Math.max(1, rawLimit))
      : 150;

    // Hỗ trợ lọc & tìm kiếm phía máy chủ cho dự án lớn (>300 công việc)
    const search = searchParams.get("search")?.trim() || undefined;
    const statusParam = searchParams.get("status")?.trim() || undefined;
    const priorityParam = searchParams.get("priority")?.trim() || undefined;
    const typeParam = searchParams.get("type")?.trim() || undefined;
    const assigneeParam = searchParams.get("assigneeId")?.trim() || undefined;
    const sprintParam = searchParams.get("sprintId")?.trim() || undefined;

    const where: Prisma.TaskWhereInput = {
      projectId,
      deletedAt: isTrash ? { not: null } : null,
      ...(statusParam && statusParam !== "ALL" ? { status: statusParam } : {}),
      ...(priorityParam &&
      priorityParam !== "ALL" &&
      Object.values(TaskPriority).includes(priorityParam as TaskPriority)
        ? { priority: priorityParam as TaskPriority }
        : {}),
      ...(typeParam && typeParam !== "ALL" ? { type: typeParam } : {}),
      ...(assigneeParam && assigneeParam !== "ALL"
        ? assigneeParam === "UNASSIGNED"
          ? { assigneeId: null }
          : { assigneeId: assigneeParam }
        : {}),
      ...(sprintParam && sprintParam !== "ALL" ? { sprintId: sprintParam } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { code: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [rawTasks, totalCount] = await Promise.all([
      prisma.task.findMany({
        where,
        include: TASK_LIST_INCLUDE,
        orderBy: isTrash
          ? [{ deletedAt: "desc" }, { id: "asc" }]
          : [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
      prisma.task.count({ where }),
    ]);

    const hasMore = rawTasks.length > limit;
    const pageRows = hasMore ? rawTasks.slice(0, limit) : rawTasks;
    const nextCursor = hasMore ? pageRows[pageRows.length - 1]?.id ?? null : null;

    const tasks = pageRows.map(({ worklogs, ...rest }) => ({
      ...rest,
      loggedHours:
        Math.round(worklogs.reduce((sum, w) => sum + w.hours, 0) * 100) / 100,
    }));

    return NextResponse.json({ tasks, totalCount, nextCursor, hasMore });
  } catch (error) {
    console.error("Lỗi lấy danh sách task:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Tạo 1 task mới hoặc hàng loạt task từ AI (hỗ trợ subtasks, IssueType, Sprint, Epic)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const rawBody = await request.json();
    const parsed = createTasksPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const { projectId, task, tasks } = parsed.data;
    const items = tasks ?? (task ? [task] : []);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        name: true,
        key: true,
        workspaceId: true,
        taskSequence: true,
        customStatuses: true,
        integrationsConfig: true,
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không được phép tạo công việc mới" },
        { status: 403 }
      );
    }

    const currentUserId = session.user.id;
    const currentUserName = session.user.name ?? "Thành viên";

    // Xác minh toàn bộ Sprint, Epic và Assignee thuộc đúng Dự án / Workspace (chống Cross-Tenant IDOR)
    const relationCheck = await validateBatchTaskRelations(prisma, {
      projectId: project.id,
      workspaceId: project.workspaceId,
      items,
    });
    if (!relationCheck.ok) {
      return NextResponse.json({ error: relationCheck.error }, { status: 400 });
    }

    // Cấp phát dải mã tuần tự nguyên tử bằng increment trong transaction để chống Race Condition
    const createdTasks = await prisma.$transaction(async (tx) => {
      const [{ codes }, currentCount] = await Promise.all([
        allocateAtomicTaskCodes(tx, project.id, items.length),
        tx.task.count({ where: { projectId: project.id, deletedAt: null } }),
      ]);

      const projectStatuses = parseProjectStatuses(project.customStatuses);
      const results: Prisma.TaskGetPayload<{ include: typeof TASK_LIST_INCLUDE }>[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const code = codes[i];
        const status = item.status ?? "TODO";
        const isDone = isCompletedStatus(status, projectStatuses);
        const isStarted = isStartedStatus(status, projectStatuses);

        const created = await tx.task.create({
          data: {
            code,
            title: item.title,
            description: item.description?.trim() || null,
            type: item.type ?? "TASK",
            status,
            priority: item.priority ?? TaskPriority.MEDIUM,
            storyPoints: item.storyPoints ?? null,
            estimatedHours: item.estimatedHours ?? null,
            position: currentCount + i,
            labels: item.labels ?? [],
            startDate: item.startDate ? new Date(item.startDate) : null,
            dueDate: item.dueDate ? new Date(item.dueDate) : null,
            startedAt: isStarted || isDone ? new Date() : null,
            completedAt: isDone ? new Date() : null,
            projectId: project.id,
            sprintId: item.sprintId || null,
            epicId: item.epicId || null,
            assigneeId: item.assigneeId || null,
            creatorId: currentUserId,
            subtasks:
              item.subtasks && item.subtasks.length > 0
                ? {
                    create: item.subtasks.map((st) => ({ title: st })),
                  }
                : undefined,
            activities: {
              create: {
                action: "CREATED",
                detail: `Đã tạo công việc ${code}`,
                actorId: currentUserId,
              },
            },
          },
          include: TASK_LIST_INCLUDE,
        });

        // Tạo thông báo cho người được giao việc (nếu khác người tạo)
        if (created.assigneeId && created.assigneeId !== currentUserId) {
          await tx.notification.create({
            data: {
              type: NotificationType.TASK_ASSIGNED,
              title: `Bạn được giao công việc ${created.code}`,
              message: `${currentUserName} đã giao "${created.title}" cho bạn.`,
              userId: created.assigneeId,
              taskId: created.id,
              actorId: currentUserId,
            },
          });
        }

        results.push(created);
      }

      return results;
    });

    // Gửi thông báo bất đồng bộ ra Discord / Telegram nếu dự án đã bật tích hợp
    if (project.integrationsConfig && createdTasks.length > 0) {
      const first = createdTasks[0];
      void dispatchProjectIntegrationEvent(project.integrationsConfig, {
        type: "taskCreated",
        projectName: project.name,
        actorName: currentUserName,
        taskCode: first.code,
        taskTitle:
          createdTasks.length > 1
            ? `${first.title} (+${createdTasks.length - 1} việc khác)`
            : first.title,
        priority: first.priority,
        status: first.status,
      });
    }

    return NextResponse.json({ tasks: createdTasks }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo task:", error);
    return NextResponse.json({ error: "Không thể tạo công việc" }, { status: 500 });
  }
}
