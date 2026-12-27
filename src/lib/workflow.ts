// Quy tắc Workflow Guards, WIP Limit và Automation Rules cho từng dự án

export interface ProjectWorkflowConfig {
  // Giới hạn số công việc tối đa ở cột Đang thực hiện (null = không giới hạn)
  wipLimitInProgress: number | null;
  // Chặn chuyển sang DONE nếu đang bị công việc khác chặn chưa hoàn thành
  blockDoneIfBlocked: boolean;
  // Chặn chuyển sang DONE nếu vẫn còn Subtask chưa hoàn thành
  blockDoneIfOpenSubtasks: boolean;
  // Tự động chuyển Task sang DONE khi 100% Subtasks đã tick xong
  autoDoneOnAllSubtasks: boolean;
  // Tự động chuyển từ TODO sang IN_PROGRESS khi gán người phụ trách
  autoInProgressOnAssign: boolean;
  // Tự động gửi thông báo cho người phụ trách khi Blocker hoàn thành
  notifyOnUnblock: boolean;
}

export const DEFAULT_WORKFLOW_CONFIG: ProjectWorkflowConfig = {
  wipLimitInProgress: 5,
  blockDoneIfBlocked: true,
  blockDoneIfOpenSubtasks: false,
  autoDoneOnAllSubtasks: true,
  autoInProgressOnAssign: false,
  notifyOnUnblock: true,
};

// Đọc và chuẩn hóa workflowConfig từ cột Json của Prisma
export function parseWorkflowConfig(raw: unknown): ProjectWorkflowConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_WORKFLOW_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const rawWip = obj.wipLimitInProgress;
  let wipLimitInProgress: number | null = DEFAULT_WORKFLOW_CONFIG.wipLimitInProgress;
  if (rawWip === null || rawWip === "") {
    wipLimitInProgress = null;
  } else if (typeof rawWip === "number" && Number.isFinite(rawWip) && rawWip >= 1 && rawWip <= 50) {
    wipLimitInProgress = Math.round(rawWip);
  }

  return {
    wipLimitInProgress,
    blockDoneIfBlocked:
      typeof obj.blockDoneIfBlocked === "boolean"
        ? obj.blockDoneIfBlocked
        : DEFAULT_WORKFLOW_CONFIG.blockDoneIfBlocked,
    blockDoneIfOpenSubtasks:
      typeof obj.blockDoneIfOpenSubtasks === "boolean"
        ? obj.blockDoneIfOpenSubtasks
        : DEFAULT_WORKFLOW_CONFIG.blockDoneIfOpenSubtasks,
    autoDoneOnAllSubtasks:
      typeof obj.autoDoneOnAllSubtasks === "boolean"
        ? obj.autoDoneOnAllSubtasks
        : DEFAULT_WORKFLOW_CONFIG.autoDoneOnAllSubtasks,
    autoInProgressOnAssign:
      typeof obj.autoInProgressOnAssign === "boolean"
        ? obj.autoInProgressOnAssign
        : DEFAULT_WORKFLOW_CONFIG.autoInProgressOnAssign,
    notifyOnUnblock:
      typeof obj.notifyOnUnblock === "boolean"
        ? obj.notifyOnUnblock
        : DEFAULT_WORKFLOW_CONFIG.notifyOnUnblock,
  };
}

export interface DoneGuardEvaluation {
  allowed: boolean;
  reasons: string[];
  blockerCodes: string[];
  openSubtasksCount: number;
}

// Kiểm tra điều kiện chuyển trạng thái sang DONE theo cấu hình Workflow của dự án
export function evaluateDoneTransitionGuards(params: {
  config: ProjectWorkflowConfig;
  openBlockerCodes: string[];
  openSubtasksCount: number;
}): DoneGuardEvaluation {
  const reasons: string[] = [];
  const { config, openBlockerCodes, openSubtasksCount } = params;

  if (config.blockDoneIfBlocked && openBlockerCodes.length > 0) {
    reasons.push(
      `Công việc đang bị chặn bởi ${openBlockerCodes.join(", ")} (chưa hoàn thành).`
    );
  }

  if (config.blockDoneIfOpenSubtasks && openSubtasksCount > 0) {
    reasons.push(
      `Vẫn còn ${openSubtasksCount} bước nhỏ (Subtask) chưa hoàn thành.`
    );
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    blockerCodes: openBlockerCodes,
    openSubtasksCount,
  };
}
