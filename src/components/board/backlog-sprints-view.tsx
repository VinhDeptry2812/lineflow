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
  ISSUE_TYPE_META,
  PRIORITY_META,
  SPRINT_STATUS_META,
  SprintItem,
  TaskItem,
} from "@/types/app";
import { cn, formatDateShort } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface BacklogSprintsViewProps {
  projectId: string;
  sprints: SprintItem[];
  tasks: TaskItem[];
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
  canEdit,
  onSelectTask,
  onRefresh,
  onQuickCreateInSprint,
}: BacklogSprintsViewProps) {
  const { showToast } = useToast();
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
        showToast(data.error ?? "Không thể tạo Sprint", "error");
        return;
      }
      showToast(`Đã tạo ${data.sprint.name}`, "success");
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
      showToast(data.error ?? "Không thể bắt đầu Sprint", "error");
      return;
    }
    showToast(`Đã bắt đầu ${sprint.name}!`, "success");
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
      showToast(data.error ?? "Không thể hoàn thành Sprint", "error");
      return;
    }
    showToast(`Đã hoàn thành ${completingSprint.name}`, "success");
    setCompletingSprint(null);
    setMoveTargetSprintId("");
    await onRefresh();
  }

  async function handleDeleteSprint(sprint: SprintItem) {
    const res = await fetch(`/api/sprints/${sprint.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Không thể xóa Sprint", "error");
      return;
    }
    showToast(`Đã xóa ${sprint.name} (các task đã đưa về Backlog)`, "info");
    await onRefresh();
  }

  async function handleAssignSprint(taskId: string, targetSprintId: string | null) {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sprintId: targetSprintId }),
    });
    if (!res.ok) {
      showToast("Không thể chuyển Sprint cho công việc", "error");
      return;
    }
    showToast(
      targetSprintId ? "Đã đưa công việc vào Sprint" : "Đã đưa công việc về Backlog",
      "success"
    );
    await onRefresh();
  }

  function renderTaskRow(task: TaskItem) {
    const typeMeta = ISSUE_TYPE_META[task.type ?? "TASK"];
    return (
      <div
        key={task.id}
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#18181b] hover:border-indigo-400/60 dark:hover:border-indigo-500/45 transition-colors"
      >
        <div
          onClick={() => onSelectTask(task)}
          className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
        >
          <span
            className={cn(
              "text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0",
              typeMeta.badgeClass
            )}
          >
            {typeMeta.shortLabel}
          </span>
          <span className="font-mono text-xs text-zinc-500 shrink-0">{task.code}</span>
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
            {task.title}
          </span>
          {task.epic && (
            <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/25 truncate max-w-[140px]">
              {task.epic.code}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {task.storyPoints !== null && task.storyPoints !== undefined && (
            <span
              title="Story Points"
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-500/25 tabular-nums"
            >
              {task.storyPoints} pts
            </span>
          )}
          <span
            className={cn(
              "text-[10px] px-2 py-0.5 rounded-full border",
              PRIORITY_META[task.priority].badgeClass
            )}
          >
            {PRIORITY_META[task.priority].label}
          </span>
          {canEdit && (
            <select
              aria-label={`Chuyển Sprint cho ${task.code}`}
              value={task.sprintId ?? ""}
              onChange={(e) => handleAssignSprint(task.id, e.target.value || null)}
              className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111114] text-slate-700 dark:text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            >
              <option value="">Backlog</option>
              {planningAndActiveSprints.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Thanh tiêu đề & tạo Sprint */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Backlog & Chu kỳ Sprint (Scrum)
          </h2>
          <p className="text-xs text-zinc-500">
            Lập kế hoạch Sprint, phân bổ Story Points và theo dõi tiến độ Epic
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setNewSprintOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/25 text-xs font-semibold tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Tạo Sprint mới
          </button>
        )}
      </div>

      {/* Form tạo Sprint mới */}
      {newSprintOpen && canEdit && (
        <form
          onSubmit={handleCreateSprint}
          className="rounded-xl border border-indigo-500/30 bg-white dark:bg-[#111114] p-4 space-y-3 shadow-sm modal-surface"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Tên Sprint (VD: Sprint 3 — Thanh toán)"
              value={sprintName}
              onChange={(e) => setSprintName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
            <input
              type="date"
              aria-label="Ngày bắt đầu Sprint"
              value={sprintStart}
              onChange={(e) => setSprintStart(e.target.value)}
              className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
            <input
              type="date"
              aria-label="Ngày kết thúc Sprint"
              value={sprintEnd}
              onChange={(e) => setSprintEnd(e.target.value)}
              className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Mục tiêu Sprint (Sprint Goal)..."
              value={sprintGoal}
              onChange={(e) => setSprintGoal(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
            />
            <button
              type="button"
              onClick={() => setNewSprintOpen(false)}
              className="px-3 py-2 rounded-xl text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              {creating ? "Đang tạo..." : "Lưu Sprint"}
            </button>
          </div>
        </form>
      )}

      {/* Tóm tắt Epic hiện có */}
      {epics.length > 0 && (
        <div className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wider mb-3">
            <Layers className="w-4 h-4" /> Danh sách Epic ({epics.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                    className="text-left p-3 rounded-xl border border-violet-200/80 dark:border-violet-500/25 bg-white dark:bg-[#18181b] hover:border-violet-400/70 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono text-violet-600 dark:text-violet-400">{ep.code}</span>
                      <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
                        {doneCount}/{children.length} xong ({pct}%)
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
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
      <div className="space-y-4">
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
              className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 space-y-3 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {sp.name}
                    </h3>
                    <span
                      className={cn(
                        "text-[11px] font-medium px-2 py-0.5 rounded-full border",
                        statusMeta.badgeClass
                      )}
                    >
                      {statusMeta.label}
                    </span>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {sprintTasks.length} việc • {donePts}/{totalPts} pts
                    </span>
                  </div>
                  {(sp.goal || sp.startDate || sp.endDate) && (
                    <div className="flex items-center gap-3 text-xs text-zinc-500 flex-wrap">
                      {sp.goal && <span>{sp.goal}</span>}
                      {(sp.startDate || sp.endDate) && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {sp.startDate ? formatDateShort(sp.startDate) : "?"} <ArrowRight className="w-3 h-3" />{" "}
                          {sp.endDate ? formatDateShort(sp.endDate) : "?"}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {canEdit && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onQuickCreateInSprint(sp.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Thêm việc
                    </button>
                    {sp.status === "PLANNING" && (
                      <button
                        type="button"
                        onClick={() => handleStartSprint(sp)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium tactile-press cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" /> Bắt đầu Sprint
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
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 text-xs font-medium cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành Sprint
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteSprint(sp)}
                      title="Xóa Sprint"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {sprintTasks.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-300 dark:border-zinc-800 rounded-xl">
                  Chưa có công việc nào trong Sprint này. Hãy chọn Sprint ở danh sách Backlog bên dưới để đưa vào.
                </div>
              ) : (
                <div className="space-y-2">{sprintTasks.map(renderTaskRow)}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Khu vực Backlog */}
      <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Backlog ({backlogTasks.length})
            </h3>
            <p className="text-xs text-zinc-500">
              Các công việc chưa được xếp vào Sprint nào
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => onQuickCreateInSprint(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm vào Backlog
            </button>
          )}
        </div>

        {backlogTasks.length === 0 ? (
          <div className="py-6 text-center text-xs text-zinc-500">
            Backlog trống — toàn bộ công việc đã được đưa vào Sprint!
          </div>
        ) : (
          <div className="space-y-2">{backlogTasks.map(renderTaskRow)}</div>
        )}
      </div>

      {/* Lịch sử Sprint đã hoàn thành */}
      {completedSprints.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 p-4">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="flex items-center gap-2 text-xs font-semibold text-zinc-500 hover:text-zinc-200"
          >
            {showCompleted ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            Sprint đã hoàn thành ({completedSprints.length})
          </button>
          {showCompleted && (
            <div className="mt-3 space-y-2">
              {completedSprints.map((sp) => (
                <div
                  key={sp.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-zinc-900/60 text-xs"
                >
                  <span className="font-medium text-slate-800 dark:text-zinc-200">{sp.name}</span>
                  <span className="text-slate-500 dark:text-zinc-500">
                    {sp.startDate ? formatDateShort(sp.startDate) : ""} -{" "}
                    {sp.endDate ? formatDateShort(sp.endDate) : ""}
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
              Hoàn thành {completingSprint.name}
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Các công việc chưa ở trạng thái &quot;Hoàn thành&quot; (DONE) sẽ được tự động di chuyển sang:
            </p>
            <select
              value={moveTargetSprintId}
              onChange={(e) => setMoveTargetSprintId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#18181b] text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            >
              <option value="">Đưa về Backlog</option>
              {planningAndActiveSprints
                .filter((s) => s.id !== completingSprint.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    Chuyển sang {s.name}
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCompletingSprint(null)}
                className="px-3.5 py-2 rounded-lg text-xs text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmCompleteSprint}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Xác nhận hoàn thành
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
