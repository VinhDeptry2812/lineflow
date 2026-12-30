import { NotificationType, Prisma } from "@prisma/client";
import {
  evaluateDoneTransitionGuards,
  ProjectWorkflowConfig,
} from "@/lib/workflow";
import {
  isCompletedStatus,
  isStartedStatus,
  ProjectStatusConfig,
} from "@/lib/project-schema";

// Giao diện tối thiểu cho các liên kết chặn giữa các công việc
export interface BlockerIncomingLink {
  type: string;
  sourceTask: {
    id: string;
    code: string;
    title: string;
    status: string;
    assigneeId?: string | null;
  };
}

export interface BlockerOutgoingLink {
  type: string;
  targetTask: {
    id: string;
    code: string;
    title: string;
    status: string;
    assigneeId?: string | null;
  };
}

// Gom danh sách mã các công việc chặn đang mở (chưa thuộc nhóm COMPLETED)
export function collectOpenBlockerCodes(
  incomingLinks: BlockerIncomingLink[],
  outgoingLinks: BlockerOutgoingLink[],
  projectStatuses: ProjectStatusConfig[]
): string[] {
  return Array.from(
    new Set([
      ...incomingLinks
        .filter(
          (l) =>
            l.type === "BLOCKS" &&
            !isCompletedStatus(l.sourceTask.status, projectStatuses)
        )
        .map((l) => l.sourceTask.code),
      ...outgoingLinks
        .filter(
          (l) =>
            l.type === "IS_BLOCKED_BY" &&
            !isCompletedStatus(l.targetTask.status, projectStatuses)
        )
        .map((l) => l.targetTask.code),
    ])
  );
}

// Đánh giá Workflow Transition Guard khi chuyển trạng thái sang nhóm COMPLETED
export function evaluateTaskDoneGuard(params: {
  workflowConfig: ProjectWorkflowConfig;
  projectStatuses: ProjectStatusConfig[];
  prevStatus: string;
  nextStatus: string;
  incomingLinks: BlockerIncomingLink[];
  outgoingLinks: BlockerOutgoingLink[];
  subtasks: Array<{ completed: boolean }>;
  forceOverride?: boolean;
}) {
  const {
    workflowConfig,
    projectStatuses,
    prevStatus,
    nextStatus,
    incomingLinks,
    outgoingLinks,
    subtasks,
    forceOverride = false,
  } = params;

  const openBlockerCodes = collectOpenBlockerCodes(
    incomingLinks,
    outgoingLinks,
    projectStatuses
  );
  const openSubtasksCount = subtasks.filter((s) => !s.completed).length;
  const targetIsCompleted = isCompletedStatus(nextStatus, projectStatuses);
  const existingIsCompleted = isCompletedStatus(prevStatus, projectStatuses);

  if (targetIsCompleted && !existingIsCompleted && !forceOverride) {
    const guard = evaluateDoneTransitionGuards({
      config: workflowConfig,
      openBlockerCodes,
      openSubtasksCount,
    });
    return {
      allowed: guard.allowed,
      reasons: guard.reasons,
      openBlockerCodes,
      openSubtasksCount,
    };
  }

  return {
    allowed: true,
    reasons: [] as string[],
    openBlockerCodes,
    openSubtasksCount,
  };
}

// Tính toán dấu mốc thời gian startedAt & completedAt theo StatusCategory
export function computeStatusTransitionTimestamps(params: {
  prevStatus: string;
  nextStatus: string;
  prevStartedAt: Date | null;
  projectStatuses: ProjectStatusConfig[];
  now?: Date;
}): {
  startedAt: Date | null | undefined;
  completedAt: Date | null | undefined;
  targetIsCompleted: boolean;
  existingIsCompleted: boolean;
} {
  const {
    prevStatus,
    nextStatus,
    prevStartedAt,
    projectStatuses,
    now = new Date(),
  } = params;

  const targetIsCompleted = isCompletedStatus(nextStatus, projectStatuses);
  const existingIsCompleted = isCompletedStatus(prevStatus, projectStatuses);

  if (prevStatus === nextStatus) {
    return {
      startedAt: undefined,
      completedAt: undefined,
      targetIsCompleted,
      existingIsCompleted,
    };
  }

  let startedAt: Date | null | undefined = undefined;
  let completedAt: Date | null | undefined = undefined;

  if (isStartedStatus(nextStatus, projectStatuses) && !prevStartedAt) {
    startedAt = now;
  }
  if (targetIsCompleted) {
    completedAt = now;
    if (!prevStartedAt) startedAt = now;
  } else if (existingIsCompleted) {
    completedAt = null;
  }

  return {
    startedAt,
    completedAt,
    targetIsCompleted,
    existingIsCompleted,
  };
}

// Tạo danh sách thông báo gỡ chặn cho các task phụ thuộc khi task chặn hoàn thành
export function buildUnblockNotificationRows(params: {
  actorId: string;
  completedTask: { id: string; code: string; title: string };
  outgoingLinks: BlockerOutgoingLink[];
  incomingLinks: BlockerIncomingLink[];
  projectStatuses: ProjectStatusConfig[];
  workflowConfig: ProjectWorkflowConfig;
}): Array<{
  type: NotificationType;
  title: string;
  message: string;
  userId: string;
  taskId: string;
  actorId: string;
}> {
  const {
    actorId,
    completedTask,
    outgoingLinks,
    incomingLinks,
    projectStatuses,
    workflowConfig,
  } = params;

  if (!workflowConfig.notifyOnUnblock) return [];

  const unblockedMap = new Map<
    string,
    { id: string; code: string; title: string; assigneeId?: string | null }
  >();

  for (const link of outgoingLinks) {
    if (
      link.type === "BLOCKS" &&
      !isCompletedStatus(link.targetTask.status, projectStatuses)
    ) {
      unblockedMap.set(link.targetTask.id, link.targetTask);
    }
  }
  for (const link of incomingLinks) {
    if (
      link.type === "IS_BLOCKED_BY" &&
      !isCompletedStatus(link.sourceTask.status, projectStatuses)
    ) {
      unblockedMap.set(link.sourceTask.id, link.sourceTask);
    }
  }

  const rows: Array<{
    type: NotificationType;
    title: string;
    message: string;
    userId: string;
    taskId: string;
    actorId: string;
  }> = [];

  for (const task of unblockedMap.values()) {
    if (task.assigneeId && task.assigneeId !== actorId) {
      rows.push({
        type: NotificationType.TASK_BLOCKED,
        title: `${task.code} đã được gỡ chặn`,
        message: `Công việc chặn ${completedTask.code} ("${completedTask.title}") vừa hoàn thành — bạn có thể tiếp tục "${task.title}".`,
        userId: task.assigneeId,
        taskId: task.id,
        actorId,
      });
    }
  }

  return rows;
}

type PrismaLikeClient = Prisma.TransactionClient | {
  sprint: { findMany: Prisma.TransactionClient["sprint"]["findMany"] };
  task: { findMany: Prisma.TransactionClient["task"]["findMany"] };
  workspaceMember: {
    findMany: Prisma.TransactionClient["workspaceMember"]["findMany"];
  };
};

// Xác minh hàng loạt quan hệ Sprint, Epic và Assignee thuộc đúng Project/Workspace (chống Cross-Tenant IDOR)
export async function validateBatchTaskRelations(
  db: PrismaLikeClient,
  params: {
    projectId: string;
    workspaceId: string;
    items: Array<{
      sprintId?: string | null;
      epicId?: string | null;
      assigneeId?: string | null;
    }>;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const sprintIds = Array.from(
    new Set(
      params.items
        .map((i) => i.sprintId)
        .filter((id): id is string => Boolean(id))
    )
  );
  const epicIds = Array.from(
    new Set(
      params.items
        .map((i) => i.epicId)
        .filter((id): id is string => Boolean(id))
    )
  );
  const assigneeIds = Array.from(
    new Set(
      params.items
        .map((i) => i.assigneeId)
        .filter((id): id is string => Boolean(id))
    )
  );

  const [validSprints, validEpics, validMembers] = await Promise.all([
    sprintIds.length > 0
      ? db.sprint.findMany({
          where: { id: { in: sprintIds }, projectId: params.projectId },
          select: { id: true },
        })
      : Promise.resolve([]),
    epicIds.length > 0
      ? db.task.findMany({
          where: {
            id: { in: epicIds },
            projectId: params.projectId,
            deletedAt: null,
          },
          select: { id: true },
        })
      : Promise.resolve([]),
    assigneeIds.length > 0
      ? db.workspaceMember.findMany({
          where: {
            workspaceId: params.workspaceId,
            userId: { in: assigneeIds },
          },
          select: { userId: true },
        })
      : Promise.resolve([]),
  ]);

  if (validSprints.length !== sprintIds.length) {
    return { ok: false, error: "Sprint không thuộc dự án hiện tại" };
  }
  if (validEpics.length !== epicIds.length) {
    return { ok: false, error: "Epic không thuộc dự án hiện tại hoặc đã bị xóa" };
  }
  if (validMembers.length !== assigneeIds.length) {
    return {
      ok: false,
      error: "Người được giao không thuộc Workspace hiện tại",
    };
  }

  return { ok: true };
}

// Cấp phát dải mã công việc tuần tự nguyên tử trong transaction (chống Race Condition trùng mã LF-x)
export async function allocateAtomicTaskCodes(
  tx: Prisma.TransactionClient,
  projectId: string,
  count: number
): Promise<{ key: string; startSeq: number; endSeq: number; codes: string[] }> {
  const safeCount = Math.max(1, count);
  const updatedProject = await tx.project.update({
    where: { id: projectId },
    data: { taskSequence: { increment: safeCount } },
    select: { key: true, taskSequence: true },
  });

  const endSeq = updatedProject.taskSequence;
  const startSeq = endSeq - safeCount + 1;
  const codes = Array.from(
    { length: safeCount },
    (_, index) => `${updatedProject.key}-${startSeq + index}`
  );

  return {
    key: updatedProject.key,
    startSeq,
    endSeq,
    codes,
  };
}
