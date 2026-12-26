"use client";

import { AlertTriangle, Calendar, CheckSquare, Download, MessageSquare } from "lucide-react";
import {
  ISSUE_TYPE_META,
  PRIORITY_META,
  STATUS_COLUMNS,
  TaskItem,
  TaskStatusType,
} from "@/types/app";
import { cn, exportTasksToCsv, formatDateShort, isTaskOverdue } from "@/lib/utils";

interface ListViewProps {
  tasks: TaskItem[];
  projectKey?: string;
  canEdit: boolean;
  onSelectTask: (task: TaskItem) => void;
  onMoveTask: (taskId: string, newStatus: TaskStatusType) => Promise<void>;
}

// Giao diện bảng danh sách công việc kiểu Linear
export function ListView({
  tasks,
  projectKey = "lineflow",
  canEdit,
  onSelectTask,
  onMoveTask,
}: ListViewProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-500 tabular-nums">
          Hiển thị {tasks.length} công việc
        </span>
        <button
          type="button"
          disabled={tasks.length === 0}
          onClick={() => exportTasksToCsv(tasks, projectKey)}
          className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-500/50 disabled:opacity-50 text-xs font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Xuất CSV
        </button>
      </div>

      <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-[#16161a]/95 backdrop-blur-xs">
            <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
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
                  className="hover:bg-indigo-50/60 dark:hover:bg-white/[0.03] focus-visible:outline-none focus-visible:bg-indigo-50 dark:focus-visible:bg-indigo-500/10 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono text-xs text-zinc-500 tabular-nums">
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
                    <div className="flex items-center gap-2 font-medium text-zinc-900 dark:text-zinc-100">
                      <span className="truncate">{task.title}</span>
                      {task.storyPoints !== null && task.storyPoints !== undefined && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-500/25 shrink-0 tabular-nums">
                          {task.storyPoints}p
                        </span>
                      )}
                      {((task.incomingLinks ?? []).some(
                        (l) => l.type === "BLOCKS" && l.sourceTask?.status !== "DONE"
                      ) ||
                        (task.outgoingLinks ?? []).some(
                          (l) => l.type === "IS_BLOCKED_BY" && l.targetTask?.status !== "DONE"
                        )) && (
                        <span
                          title="Đang bị chặn"
                          className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 shrink-0"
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
                            className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500"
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
                      className="text-xs rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-60"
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
                  <td className="py-3 px-4 text-xs text-zinc-500">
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
                          className="w-5 h-5 rounded-full shrink-0"
                        />
                        <span className="truncate text-zinc-700 dark:text-zinc-300">
                          {task.assignee.name}
                        </span>
                      </div>
                    ) : (
                      <span>Chưa giao</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right text-xs text-zinc-500 tabular-nums">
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
                              ? "bg-rose-500/15 text-rose-400 font-medium"
                              : "text-zinc-500"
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
                <td colSpan={6} className="py-10 text-center text-sm text-zinc-500">
                  Không tìm thấy công việc phù hợp bộ lọc.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </div>
    </div>
  );
}
