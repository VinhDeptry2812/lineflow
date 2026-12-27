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
  ISSUE_TYPE_META,
  PRIORITY_META,
  STATUS_COLUMNS,
  SprintItem,
  TaskItem,
  TaskPriorityType,
  TaskStatusType,
} from "@/types/app";
import { cn, formatDateShort, isTaskOverdue } from "@/lib/utils";
import { exportTasksToCsv } from "@/lib/csv";
import { ImportCsvModal } from "@/components/task/import-csv-modal";
import { useToast } from "@/components/ui/toast";

interface ListViewProps {
  tasks: TaskItem[];
  sprints?: SprintItem[];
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
  projectId,
  projectKey = "lineflow",
  canEdit,
  onSelectTask,
  onMoveTask,
  onBulkUpdated,
}: ListViewProps) {
  const { showToast } = useToast();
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
        showToast(data.error ?? "Không thể thực hiện thao tác hàng loạt", "error");
        return;
      }

      showToast(
        payload.action === "delete"
          ? `Đã xóa ${data.affectedCount} công việc`
          : `Đã cập nhật ${data.affectedCount} công việc`,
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
    <div className="space-y-3 pb-16">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 dark:text-zinc-500 tabular-nums">
          Hiển thị {tasks.length} công việc
          {activeSelectedIds.length > 0 && (
            <span className="ml-2 text-indigo-600 dark:text-indigo-400 font-medium">
              • Đã chọn {activeSelectedIds.length}
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {canEdit && projectId && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-500/50 text-xs font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Nhập CSV
            </button>
          )}
          <button
            type="button"
            disabled={tasks.length === 0}
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-500/50 disabled:opacity-50 text-xs font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Xuất CSV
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
              <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                {canEdit && (
                  <th className="py-2.5 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả công việc"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 dark:border-zinc-700 accent-indigo-600 cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-2.5 px-4 w-28">Mã</th>
                <th className="py-2.5 px-4">Tiêu đề</th>
                <th className="py-2.5 px-4 w-36">Trạng thái</th>
                <th className="py-2.5 px-4 w-32">Ưu tiên</th>
                <th className="py-2.5 px-4 w-44">Người phụ trách</th>
                <th className="py-2.5 px-4 w-32 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
              {tasks.map((task) => {
                const completedSub = task.subtasks.filter((s) => s.completed).length;
                const overdue = isTaskOverdue(task.dueDate, task.status);
                const isSelected = selectedIds.has(task.id);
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
                        className="py-3 pl-4 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Chọn công việc ${task.code}`}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(task.id)}
                          className="rounded border-slate-300 dark:border-zinc-700 accent-indigo-600 cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-zinc-500 tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "text-[9px] font-semibold px-1.5 py-0.5 rounded border",
                            ISSUE_TYPE_META[task.type ?? "TASK"].badgeClass
                          )}
                        >
                          {ISSUE_TYPE_META[task.type ?? "TASK"].shortLabel}
                        </span>
                        <span>{task.code}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-0">
                      <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-zinc-100">
                        <span className="truncate">{task.title}</span>
                        {task.storyPoints !== null &&
                          task.storyPoints !== undefined && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-500/25 shrink-0 tabular-nums">
                              {task.storyPoints}p
                            </span>
                          )}
                        {((task.incomingLinks ?? []).some(
                          (l) =>
                            l.type === "BLOCKS" && l.sourceTask?.status !== "DONE"
                        ) ||
                          (task.outgoingLinks ?? []).some(
                            (l) =>
                              l.type === "IS_BLOCKED_BY" &&
                              l.targetTask?.status !== "DONE"
                          )) && (
                          <span
                            title="Đang bị chặn"
                            className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0"
                          >
                            <AlertTriangle className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      {task.labels.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {task.labels.map((lb) => (
                            <span
                              key={lb}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400"
                            >
                              {lb}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td
                      className="py-3 px-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`Trạng thái của ${task.code}`}
                        disabled={!canEdit}
                        value={task.status}
                        onChange={(e) =>
                          onMoveTask(task.id, e.target.value as TaskStatusType)
                        }
                        className="text-xs rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-60"
                      >
                        {STATUS_COLUMNS.map((col) => (
                          <option key={col.id} value={col.id}>
                            {col.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={cn(
                          "text-[11px] font-medium px-2 py-0.5 rounded-full border",
                          PRIORITY_META[task.priority].badgeClass
                        )}
                      >
                        {PRIORITY_META[task.priority].label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-zinc-500">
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
                            width={20}
                            height={20}
                            loading="lazy"
                            decoding="async"
                            className="w-5 h-5 rounded-full shrink-0"
                          />
                          <span className="truncate text-slate-700 dark:text-zinc-300">
                            {task.assignee.name}
                          </span>
                        </div>
                      ) : (
                        <span>Chưa giao</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500 dark:text-zinc-500 tabular-nums">
                      <div className="inline-flex items-center gap-2.5">
                        {task.subtasks.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                            {completedSub}/{task.subtasks.length}
                          </span>
                        )}
                        {(task._count?.comments ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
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
                            {formatDateShort(task.dueDate)}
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
                    className="py-10 text-center text-sm text-slate-500 dark:text-zinc-500"
                  >
                    Không tìm thấy công việc phù hợp bộ lọc.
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
            Đã chọn {activeSelectedIds.length} việc
          </span>

          <select
            aria-label="Đổi trạng thái hàng loạt"
            disabled={bulkBusy}
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value as TaskStatusType | "";
              if (val) void runBulkAction({ action: "update", status: val });
              e.target.value = "";
            }}
            className="h-8 text-xs px-2.5 rounded-lg bg-slate-50 dark:bg-[#1c1c22] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200"
          >
            <option value="">Đổi trạng thái…</option>
            {STATUS_COLUMNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Đổi độ ưu tiên hàng loạt"
            disabled={bulkBusy}
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value as TaskPriorityType | "";
              if (val) void runBulkAction({ action: "update", priority: val });
              e.target.value = "";
            }}
            className="h-8 text-xs px-2.5 rounded-lg bg-slate-50 dark:bg-[#1c1c22] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200"
          >
            <option value="">Đổi ưu tiên…</option>
            {(Object.keys(PRIORITY_META) as TaskPriorityType[]).map((k) => (
              <option key={k} value={k}>
                {PRIORITY_META[k].label}
              </option>
            ))}
          </select>

          {sprints.length > 0 && (
            <select
              aria-label="Gán Sprint hàng loạt"
              disabled={bulkBusy}
              defaultValue=""
              onChange={(e) => {
                const val = e.target.value;
                if (val === "__BACKLOG__") {
                  void runBulkAction({ action: "update", sprintId: null });
                } else if (val) {
                  void runBulkAction({ action: "update", sprintId: val });
                }
                e.target.value = "";
              }}
              className="h-8 text-xs px-2.5 rounded-lg bg-slate-50 dark:bg-[#1c1c22] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200"
            >
              <option value="">Gán Sprint…</option>
              <option value="__BACKLOG__">Đưa về Backlog</option>
              {sprints
                .filter((s) => s.status !== "COMPLETED")
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          )}

          {confirmBulkDelete ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulkAction({ action: "delete" })}
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Xác nhận xóa ({activeSelectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(false)}
                className="h-8 px-2 text-xs text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
              >
                Hủy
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
              Xóa
            </button>
          )}

          <button
            type="button"
            aria-label="Bỏ chọn tất cả"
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
