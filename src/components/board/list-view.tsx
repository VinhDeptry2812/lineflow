"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  Download,
  MessageSquare,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  PRIORITY_META,
  SprintItem,
  TaskItem,
  TaskPriorityType,
  TaskStatusType,
} from "@/types/app";
import {
  buildStatusSelectOptions,
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getIssueTypeMeta,
  isCompletedStatus,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
} from "@/lib/project-schema";
import { cn, formatDateShort, isTaskOverdue } from "@/lib/utils";
import { exportTasksToCsv } from "@/lib/csv";
import { ImportCsvModal } from "@/components/task/import-csv-modal";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";

interface ListViewProps {
  tasks: TaskItem[];
  sprints?: SprintItem[];
  statuses?: ProjectStatusConfig[];
  issueTypes?: ProjectIssueTypeConfig[];
  projectId?: string;
  projectKey?: string;
  canEdit: boolean;
  onSelectTask: (task: TaskItem) => void;
  onMoveTask: (taskId: string, newStatus: TaskStatusType) => Promise<void>;
  onBulkUpdated?: () => Promise<void>;
}

// Giao diện bảng danh sách công việc kiểu Linear (hỗ trợ chọn nhiều, Bulk Actions & Xuất/Nhập CSV)
export function ListView({
  tasks,
  sprints = [],
  statuses = DEFAULT_PROJECT_STATUSES,
  issueTypes = DEFAULT_PROJECT_ISSUE_TYPES,
  projectId,
  projectKey = "lineflow",
  canEdit,
  onSelectTask,
  onMoveTask,
  onBulkUpdated,
}: ListViewProps) {
  const { showToast } = useToast();
  const { t, locale, getPriorityLabel, getStatusLabel } = useI18n();
  const legacySuffix = locale === "vi" ? "Đã xóa" : "Legacy";
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // Xuất danh sách công việc đang lọc ra file CSV chuẩn UTF-8 BOM tiếng Việt
  function handleExportCsv() {
    const csv = exportTasksToCsv(tasks);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${projectKey.toLowerCase()}-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const visibleTaskIdSet = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks]);

  // Chỉ giữ các ID vẫn đang nằm trong danh sách lọc hiện tại
  const activeSelectedIds = useMemo(
    () => Array.from(selectedIds).filter((id) => visibleTaskIdSet.has(id)),
    [selectedIds, visibleTaskIdSet]
  );

  const allSelected =
    tasks.length > 0 && activeSelectedIds.length === tasks.length;

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(tasks.map((t) => t.id)));
    }
    setConfirmBulkDelete(false);
  }

  function toggleSelectOne(taskId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
    setConfirmBulkDelete(false);
  }

  async function runBulkAction(payload: {
    action: "update" | "delete";
    status?: TaskStatusType;
    priority?: TaskPriorityType;
    sprintId?: string | null;
  }) {
    if (activeSelectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/tasks/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskIds: activeSelectedIds,
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }

      showToast(
        payload.action === "delete"
          ? locale === "vi"
            ? `Đã chuyển ${data.affectedCount} công việc vào Thùng rác`
            : `Moved ${data.affectedCount} tasks to Trash`
          : locale === "vi"
          ? `Đã cập nhật ${data.affectedCount} công việc`
          : `Updated ${data.affectedCount} tasks`,
        "success"
      );
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
      if (onBulkUpdated) await onBulkUpdated();
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-2.5 pb-16">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 dark:text-zinc-500 tabular-nums">
          {tasks.length} {t.common.tasks}
          {activeSelectedIds.length > 0 && (
            <span className="ml-2 text-indigo-600 dark:text-indigo-400 font-medium">
              • {activeSelectedIds.length} {t.board.list.selectedCount}
            </span>
          )}
        </span>
        <div className="flex items-center gap-1.5">
          {canEdit && projectId && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-500/50 text-xs font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {t.common.importCsv}
            </button>
          )}
          <button
            type="button"
            disabled={tasks.length === 0}
            onClick={handleExportCsv}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-500/50 disabled:opacity-50 text-xs font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.common.exportCsv}
          </button>
        </div>
      </div>

      {projectId && (
        <ImportCsvModal
          open={importOpen}
          projectId={projectId}
          onClose={() => setImportOpen(false)}
          onImported={async () => {
            if (onBulkUpdated) await onBulkUpdated();
          }}
        />
      )}

      <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-[#16161a]/95 backdrop-blur-xs">
              <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-micro font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                {canEdit && (
                  <th className="py-2 pl-3 pr-2 w-9">
                    <input
                      type="checkbox"
                      aria-label={t.ai.generator.selectAll}
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 dark:border-zinc-700 accent-indigo-600 cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-2 px-3 w-28">{t.board.list.colCode}</th>
                <th className="py-2 px-3">{t.board.list.colTitle}</th>
                <th className="py-2 px-3 w-36">{t.board.list.colStatus}</th>
                <th className="py-2 px-3 w-28">{t.board.list.colPriority}</th>
                <th className="py-2 px-3 w-40">{t.board.list.colAssignee}</th>
                <th className="py-2 px-3 w-32 text-right">{t.board.list.colDueDate}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-control">
              {tasks.map((task) => {
                const completedSub = task.subtasks.filter((s) => s.completed).length;
                const overdue = isTaskOverdue(task.dueDate, task.status, statuses);
                const isSelected = selectedIds.has(task.id);
                const typeMeta = getIssueTypeMeta(task.type ?? "TASK", issueTypes);
                return (
                  <tr
                    key={task.id}
                    tabIndex={0}
                    onClick={() => onSelectTask(task)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectTask(task);
                      }
                    }}
                    className={cn(
                      "hover:bg-indigo-50/60 dark:hover:bg-white/[0.03] focus-visible:outline-none focus-visible:bg-indigo-50 dark:focus-visible:bg-indigo-500/10 transition-colors cursor-pointer",
                      isSelected && "bg-indigo-50/80 dark:bg-indigo-500/[0.09]"
                    )}
                  >
                    {canEdit && (
                      <td
                        className="py-2 pl-3 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={task.code}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(task.id)}
                          className="rounded border-slate-300 dark:border-zinc-700 accent-indigo-600 cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-2 px-3 font-mono text-micro text-slate-500 dark:text-zinc-400 tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "text-micro font-semibold px-1 py-0.5 rounded border",
                            typeMeta.badgeClass
                          )}
                        >
                          {typeMeta.shortLabel}
                        </span>
                        <span>{task.code}</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 min-w-0">
                      <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-zinc-100">
                        <span className="truncate">{task.title}</span>
                        {task.storyPoints !== null &&
                          task.storyPoints !== undefined && (
                            <span className="text-micro font-mono font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-500/25 shrink-0 tabular-nums">
                              {task.storyPoints}p
                            </span>
                          )}
                        {((task.incomingLinks ?? []).some(
                          (l) =>
                            l.type === "BLOCKS" &&
                            l.sourceTask &&
                            !isCompletedStatus(l.sourceTask.status, statuses)
                        ) ||
                          (task.outgoingLinks ?? []).some(
                            (l) =>
                              l.type === "IS_BLOCKED_BY" &&
                              l.targetTask &&
                              !isCompletedStatus(l.targetTask.status, statuses)
                          )) && (
                          <span
                            title={t.board.blockedBadge}
                            className="inline-flex items-center gap-0.5 text-micro px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0"
                          >
                            <AlertTriangle className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      {task.labels.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {task.labels.map((lb) => (
                            <span
                              key={lb}
                              className="text-micro px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400"
                            >
                              {lb}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td
                      className="py-2 px-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <CustomSelect
                        ariaLabel={`${t.board.list.colStatus} ${task.code}`}
                        disabled={!canEdit}
                        value={task.status}
                        onChange={(val) =>
                          onMoveTask(task.id, val as TaskStatusType)
                        }
                        searchable={false}
                        size="xs"
                        className="min-w-[116px]"
                        options={buildStatusSelectOptions({
                          statuses,
                          currentStatus: task.status,
                          getLabel: getStatusLabel,
                          legacySuffix,
                        })}
                      />
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={cn(
                          "text-micro font-medium px-2 py-0.5 rounded-full border",
                          PRIORITY_META[task.priority].badgeClass
                        )}
                      >
                        {getPriorityLabel(task.priority)}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-500 dark:text-zinc-500">
                      {task.assignee ? (
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={
                              task.assignee.avatarUrl ??
                              `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                                task.assignee.name
                              )}`
                            }
                            alt={task.assignee.name}
                            width={18}
                            height={18}
                            loading="lazy"
                            decoding="async"
                            className="w-4.5 h-4.5 rounded-full shrink-0"
                          />
                          <span className="truncate text-slate-700 dark:text-zinc-300">
                            {task.assignee.name}
                          </span>
                        </div>
                      ) : (
                        <span>{t.common.unassigned}</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right text-xs text-slate-500 dark:text-zinc-500 tabular-nums">
                      <div className="inline-flex items-center gap-2">
                        {task.subtasks.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <CheckSquare className="w-3 h-3" aria-hidden="true" />
                            {completedSub}/{task.subtasks.length}
                          </span>
                        )}
                        {(task._count?.comments ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" aria-hidden="true" />
                            {task._count?.comments}
                          </span>
                        )}
                        {task.dueDate && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded",
                              overdue
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 font-medium"
                                : "text-slate-500 dark:text-zinc-500"
                            )}
                          >
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            {formatDateShort(task.dueDate, locale)}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {tasks.length === 0 && (
                <tr>
                  <td
                    colSpan={canEdit ? 7 : 6}
                    className="py-10 text-center text-xs text-slate-500 dark:text-zinc-500"
                  >
                    {t.board.list.emptyTitle}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Thanh thao tác hàng loạt nổi (Floating Bulk Action Bar) */}
      {canEdit && activeSelectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[95vw] rounded-2xl border border-indigo-200 dark:border-indigo-500/35 bg-white/95 dark:bg-[#141418]/95 backdrop-blur-xl shadow-2xl px-4 py-2.5 flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums pr-2 border-r border-slate-200 dark:border-white/10">
            {activeSelectedIds.length} {t.board.list.selectedCount}
          </span>

          <CustomSelect
            ariaLabel={t.board.list.bulkStatus}
            disabled={bulkBusy}
            value=""
            placeholder={t.board.list.bulkStatus}
            onChange={(val) => {
              if (val) void runBulkAction({ action: "update", status: val as TaskStatusType });
            }}
            searchable={false}
            size="xs"
            className="h-8"
            options={buildStatusSelectOptions({
              statuses,
              getLabel: getStatusLabel,
              legacySuffix,
            })}
          />

          <CustomSelect
            ariaLabel={t.board.list.bulkPriority}
            disabled={bulkBusy}
            value=""
            placeholder={t.board.list.bulkPriority}
            onChange={(val) => {
              if (val) void runBulkAction({ action: "update", priority: val as TaskPriorityType });
            }}
            searchable={false}
            size="xs"
            className="h-8"
            options={(Object.keys(PRIORITY_META) as TaskPriorityType[]).map((k) => ({
              value: k,
              label: getPriorityLabel(k),
              dotClass:
                k === "URGENT"
                  ? "bg-rose-500"
                  : k === "HIGH"
                  ? "bg-amber-500"
                  : k === "MEDIUM"
                  ? "bg-indigo-500"
                  : "bg-slate-400",
            }))}
          />

          {sprints.length > 0 && (
            <CustomSelect
              ariaLabel={t.board.backlog.assignToSprint}
              disabled={bulkBusy}
              value=""
              placeholder={t.board.backlog.assignToSprint}
              onChange={(val) => {
                if (val === "__BACKLOG__") {
                  void runBulkAction({ action: "update", sprintId: null });
                } else if (val) {
                  void runBulkAction({ action: "update", sprintId: val });
                }
              }}
              searchable={sprints.length > 4}
              size="xs"
              className="h-8"
              options={[
                { value: "__BACKLOG__", label: t.board.backlog.moveToBacklog },
                ...sprints
                  .filter((s) => s.status !== "COMPLETED")
                  .map((s) => ({
                    value: s.id,
                    label: s.name,
                    badge: s.status,
                  })),
              ]}
            />
          )}

          {confirmBulkDelete ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulkAction({ action: "delete" })}
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                {t.common.confirm} ({activeSelectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(false)}
                className="h-8 px-2 text-xs text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setConfirmBulkDelete(true)}
              className="h-8 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {t.common.delete}
            </button>
          )}

          <button
            type="button"
            aria-label={t.board.list.clearSelection}
            onClick={() => {
              setSelectedIds(new Set());
              setConfirmBulkDelete(false);
            }}
            className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
