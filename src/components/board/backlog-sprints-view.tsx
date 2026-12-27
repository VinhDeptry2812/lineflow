"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import {
  PRIORITY_META,
  SPRINT_STATUS_META,
  SprintItem,
  TaskItem,
} from "@/types/app";
import {
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getIssueTypeMeta,
  isCompletedStatus,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
} from "@/lib/project-schema";
import { cn, formatDateShort } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";

interface BacklogSprintsViewProps {
  projectId: string;
  sprints: SprintItem[];
  tasks: TaskItem[];
  statuses?: ProjectStatusConfig[];
  issueTypes?: ProjectIssueTypeConfig[];
  canEdit: boolean;
  onSelectTask: (task: TaskItem) => void;
  onRefresh: () => Promise<void>;
  onQuickCreateInSprint: (sprintId: string | null) => void;
}

// Giao diện lập kế hoạch Backlog & Quản lý chu kỳ Sprint chuẩn Scrum Jira
export function BacklogSprintsView({
  projectId,
  sprints,
  tasks,
  statuses = DEFAULT_PROJECT_STATUSES,
  issueTypes = DEFAULT_PROJECT_ISSUE_TYPES,
  canEdit,
  onSelectTask,
  onRefresh,
  onQuickCreateInSprint,
}: BacklogSprintsViewProps) {
  const { showToast } = useToast();
  const { t, locale, getPriorityLabel, getSprintStatusLabel } = useI18n();
  const [newSprintOpen, setNewSprintOpen] = useState(false);
  const [sprintName, setSprintName] = useState("");
  const [sprintGoal, setSprintGoal] = useState("");
  const [sprintStart, setSprintStart] = useState("");
  const [sprintEnd, setSprintEnd] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  // Modal hoàn thành Sprint để chuyển các task chưa xong
  const [completingSprint, setCompletingSprint] = useState<SprintItem | null>(null);
  const [moveTargetSprintId, setMoveTargetSprintId] = useState<string>("");

  const planningAndActiveSprints = useMemo(
    () => sprints.filter((s) => s.status !== "COMPLETED"),
    [sprints]
  );

  const completedSprints = useMemo(
    () => sprints.filter((s) => s.status === "COMPLETED"),
    [sprints]
  );

  const backlogTasks = useMemo(
    () => tasks.filter((t) => !t.sprintId && t.type !== "EPIC"),
    [tasks]
  );

  const epics = useMemo(() => tasks.filter((t) => t.type === "EPIC"), [tasks]);

  async function handleCreateSprint(e: React.FormEvent) {
    e.preventDefault();
    if (!sprintName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/sprints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          name: sprintName.trim(),
          goal: sprintGoal.trim() || null,
          startDate: sprintStart || null,
          endDate: sprintEnd || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }
      showToast(
        locale === "vi" ? `Đã tạo ${data.sprint.name}` : `Created ${data.sprint.name}`,
        "success"
      );
      setSprintName("");
      setSprintGoal("");
      setSprintStart("");
      setSprintEnd("");
      setNewSprintOpen(false);
      await onRefresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleStartSprint(sprint: SprintItem) {
    const res = await fetch(`/api/sprints/${sprint.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? t.common.unknownError, "error");
      return;
    }
    showToast(
      locale === "vi" ? `Đã bắt đầu ${sprint.name}!` : `Started ${sprint.name}!`,
      "success"
    );
    await onRefresh();
  }

  async function handleConfirmCompleteSprint() {
    if (!completingSprint) return;
    const res = await fetch(`/api/sprints/${completingSprint.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "COMPLETED",
        moveIncompleteToSprintId: moveTargetSprintId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? t.common.unknownError, "error");
      return;
    }
    showToast(
      locale === "vi"
        ? `Đã hoàn thành ${completingSprint.name}`
        : `Completed ${completingSprint.name}`,
      "success"
    );
    setCompletingSprint(null);
    setMoveTargetSprintId("");
    await onRefresh();
  }

  async function handleDeleteSprint(sprint: SprintItem) {
    const res = await fetch(`/api/sprints/${sprint.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    showToast(
      locale === "vi"
        ? `Đã xóa ${sprint.name} (các task đã đưa về Backlog)`
        : `Deleted ${sprint.name} (tasks moved to Backlog)`,
      "info"
    );
    await onRefresh();
  }

  async function handleAssignSprint(taskId: string, targetSprintId: string | null) {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sprintId: targetSprintId }),
    });
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    showToast(
      targetSprintId
        ? locale === "vi"
          ? "Đã đưa công việc vào Sprint"
          : "Moved task to Sprint"
        : locale === "vi"
        ? "Đã đưa công việc về Backlog"
        : "Moved task to Backlog",
      "success"
    );
    await onRefresh();
  }

  function renderTaskRow(task: TaskItem) {
    const typeMeta = getIssueTypeMeta(task.type ?? "TASK", issueTypes);
    const done = isCompletedStatus(task.status, statuses);
    return (
      <div
        key={task.id}
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#18181b] hover:border-indigo-400/60 dark:hover:border-indigo-500/45 transition-colors",
          done && "opacity-75"
        )}
      >
        <div
          onClick={() => onSelectTask(task)}
          className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer"
        >
          <span
            className={cn(
              "text-[9.5px] font-semibold px-1.5 py-0.5 rounded border shrink-0",
              typeMeta.badgeClass
            )}
          >
            {typeMeta.shortLabel}
          </span>
          <span className="font-mono text-xs text-slate-500 dark:text-zinc-400 shrink-0 tabular-nums">
            {task.code}
          </span>
          <span className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 truncate">
            {task.title}
          </span>
          {task.epic && (
            <span className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/25 truncate max-w-[140px]">
              {task.epic.code}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {task.storyPoints !== null && task.storyPoints !== undefined && (
            <span
              title={t.task.storyPointsLabel}
              className="text-[10.5px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-500/25 tabular-nums"
            >
              {task.storyPoints} {t.board.backlog.pointsTotal}
            </span>
          )}
          <span
            className={cn(
              "text-[10px] px-2 py-0.5 rounded-full border",
              PRIORITY_META[task.priority].badgeClass
            )}
          >
            {getPriorityLabel(task.priority)}
          </span>
          {canEdit && (
            <CustomSelect
              ariaLabel={`${t.board.backlog.assignToSprint} ${task.code}`}
              value={task.sprintId ?? ""}
              onChange={(val) => handleAssignSprint(task.id, val || null)}
              searchable={planningAndActiveSprints.length > 4}
              size="xs"
              align="right"
              className="max-w-[160px]"
              options={[
                { value: "", label: t.common.backlog },
                ...planningAndActiveSprints.map((sp) => ({
                  value: sp.id,
                  label: sp.name,
                  badge: getSprintStatusLabel(sp.status),
                })),
              ]}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Thanh tiêu đề & tạo Sprint */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            {t.board.backlog.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {locale === "vi"
              ? "Lập kế hoạch Sprint, phân bổ Story Points và theo dõi tiến độ Epic"
              : "Plan Sprints, allocate Story Points, and track Epic progress"}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setNewSprintOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/25 text-xs font-semibold tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> {t.board.backlog.createSprint}
          </button>
        )}
      </div>

      {/* Form tạo Sprint mới */}
      {newSprintOpen && canEdit && (
        <form
          onSubmit={handleCreateSprint}
          className="rounded-xl border border-indigo-500/30 bg-white dark:bg-[#111114] p-3.5 space-y-2.5 shadow-sm modal-surface"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              placeholder={t.board.backlog.sprintNamePlaceholder}
              value={sprintName}
              onChange={(e) => setSprintName(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-xs"
            />
            <input
              type="date"
              aria-label={t.board.backlog.startDate}
              value={sprintStart}
              onChange={(e) => setSprintStart(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-xs"
            />
            <input
              type="date"
              aria-label={t.board.backlog.endDate}
              value={sprintEnd}
              onChange={(e) => setSprintEnd(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder={t.board.backlog.sprintGoalPlaceholder}
              value={sprintGoal}
              onChange={(e) => setSprintGoal(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-xs"
            />
            <button
              type="button"
              onClick={() => setNewSprintOpen(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              {creating ? t.common.creating : t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Tóm tắt Epic hiện có */}
      {epics.length > 0 && (
        <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wider mb-2.5">
            <Layers className="w-3.5 h-3.5" /> Epics ({epics.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {epics.map((ep) => {
              const children = tasks.filter((t) => t.epicId === ep.id);
              const doneCount = children.filter((t) => t.status === "DONE").length;
              const pct =
                children.length > 0 ? Math.round((doneCount / children.length) * 100) : 0;
              return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => onSelectTask(ep)}
                    className="text-left p-2.5 rounded-lg border border-violet-200/80 dark:border-violet-500/25 bg-white dark:bg-[#18181b] hover:border-violet-400/70 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono text-violet-600 dark:text-violet-400">{ep.code}</span>
                      <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
                        {doneCount}/{children.length} {t.common.done} ({pct}%)
                      </span>
                    </div>
                    <p className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 truncate">
                      {ep.title}
                    </p>
                    <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Danh sách các Sprint đang hoạt động hoặc đang lập kế hoạch */}
      <div className="space-y-3">
        {planningAndActiveSprints.map((sp) => {
          const sprintTasks = tasks.filter((t) => t.sprintId === sp.id && t.type !== "EPIC");
          const totalPts = sprintTasks.reduce((acc, t) => acc + (t.storyPoints ?? 0), 0);
          const donePts = sprintTasks
            .filter((t) => t.status === "DONE")
            .reduce((acc, t) => acc + (t.storyPoints ?? 0), 0);
          const statusMeta = SPRINT_STATUS_META[sp.status];

          return (
            <div
              key={sp.id}
              className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-3.5 space-y-2.5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      {sp.name}
                    </h3>
                    <span
                      className={cn(
                        "text-[10.5px] font-medium px-2 py-0.5 rounded-full border",
                        statusMeta.badgeClass
                      )}
                    >
                      {getSprintStatusLabel(sp.status)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                      {sprintTasks.length} {t.common.tasks} • {donePts}/{totalPts} {t.board.backlog.pointsTotal}
                    </span>
                  </div>
                  {(sp.goal || sp.startDate || sp.endDate) && (
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-zinc-400 flex-wrap">
                      {sp.goal && <span>{sp.goal}</span>}
                      {(sp.startDate || sp.endDate) && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5" />
                          {sp.startDate ? formatDateShort(sp.startDate, locale) : "?"}{" "}
                          <ArrowRight className="w-3 h-3" />{" "}
                          {sp.endDate ? formatDateShort(sp.endDate, locale) : "?"}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onQuickCreateInSprint(sp.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> {t.board.addTaskHere}
                    </button>
                    {sp.status === "PLANNING" && (
                      <button
                        type="button"
                        onClick={() => handleStartSprint(sp)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium tactile-press cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" /> {t.board.backlog.startSprint}
                      </button>
                    )}
                    {sp.status === "ACTIVE" && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompletingSprint(sp);
                          const nextPlan = planningAndActiveSprints.find(
                            (p) => p.id !== sp.id && p.status === "PLANNING"
                          );
                          setMoveTargetSprintId(nextPlan?.id ?? "");
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 text-xs font-medium cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t.board.backlog.completeSprint}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteSprint(sp)}
                      title={t.board.backlog.deleteSprint}
                      aria-label={t.board.backlog.deleteSprint}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {sprintTasks.length === 0 ? (
                <div className="py-5 text-center text-xs text-slate-500 dark:text-zinc-500 border border-dashed border-slate-300/80 dark:border-zinc-800 rounded-lg">
                  {t.board.backlog.emptySprint}
                </div>
              ) : (
                <div className="space-y-1.5">{sprintTasks.map(renderTaskRow)}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Khu vực Backlog */}
      <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-3.5 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {t.board.backlog.backlogSection} ({backlogTasks.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {locale === "vi"
                ? "Các công việc chưa được xếp vào Sprint nào"
                : "Tasks not yet assigned to a Sprint"}
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => onQuickCreateInSprint(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-xs hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t.board.addTaskHere}
            </button>
          )}
        </div>

        {backlogTasks.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-500 dark:text-zinc-500">
            {t.board.backlog.emptyBacklog}
          </div>
        ) : (
          <div className="space-y-1.5">{backlogTasks.map(renderTaskRow)}</div>
        )}
      </div>

      {/* Lịch sử Sprint đã hoàn thành */}
      {completedSprints.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800/80 p-3.5">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
          >
            {showCompleted ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            {getSprintStatusLabel("COMPLETED")} ({completedSprints.length})
          </button>
          {showCompleted && (
            <div className="mt-2.5 space-y-1.5">
              {completedSprints.map((sp) => (
                <div
                  key={sp.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100/80 dark:bg-zinc-900/60 text-xs"
                >
                  <span className="font-medium text-slate-800 dark:text-zinc-200">{sp.name}</span>
                  <span className="text-slate-500 dark:text-zinc-500 tabular-nums">
                    {sp.startDate ? formatDateShort(sp.startDate, locale) : ""} -{" "}
                    {sp.endDate ? formatDateShort(sp.endDate, locale) : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal xác nhận Hoàn thành Sprint */}
      {completingSprint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/70 backdrop-blur-xs p-4 modal-backdrop">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] p-5 space-y-4 shadow-2xl modal-surface">
            <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              {t.board.backlog.completeModalTitle}: {completingSprint.name}
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              {t.board.backlog.completeModalDesc}
            </p>
            <CustomSelect
              ariaLabel={t.board.backlog.completeModalTitle}
              value={moveTargetSprintId}
              onChange={setMoveTargetSprintId}
              searchable={planningAndActiveSprints.length > 4}
              size="md"
              className="w-full"
              options={[
                { value: "", label: t.board.backlog.moveToBacklog },
                ...planningAndActiveSprints
                  .filter((s) => s.id !== completingSprint.id)
                  .map((s) => ({
                    value: s.id,
                    label: s.name,
                    badge: getSprintStatusLabel(s.status),
                  })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCompletingSprint(null)}
                className="px-3.5 py-2 rounded-lg text-xs text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmCompleteSprint}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                {t.common.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
