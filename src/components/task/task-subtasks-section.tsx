"use client";

import { useState } from "react";
import { Calendar, CheckSquare, Plus, Square, Trash2, User } from "lucide-react";
import { SubtaskItem, WorkspaceMemberItem } from "@/types/app";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn, formatDateShort, toDateInputValue } from "@/lib/utils";

interface TaskSubtasksSectionProps {
  subtasks: SubtaskItem[];
  members: WorkspaceMemberItem[];
  canEdit: boolean;
  onToggleSubtask: (sub: SubtaskItem) => Promise<void>;
  onAddSubtask: (payload: {
    title: string;
    assigneeId?: string | null;
    dueDate?: string | null;
  }) => Promise<boolean>;
  onUpdateSubtask: (
    subtaskId: string,
    patch: { assigneeId?: string | null; dueDate?: string | null }
  ) => Promise<void>;
  onDeleteSubtask: (subtaskId: string) => Promise<void>;
}

// Kiểm tra 1 việc con có bị quá hạn hay không
function isSubtaskOverdue(dueDate: string | null | undefined, completed: boolean): boolean {
  if (!dueDate || completed) return false;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  return dueDay < todayStart;
}

// Khu vực quản lý danh sách công việc con (hỗ trợ Assignee & Due Date cho từng subtask)
export function TaskSubtasksSection({
  subtasks,
  members,
  canEdit,
  onToggleSubtask,
  onAddSubtask,
  onUpdateSubtask,
  onDeleteSubtask,
}: TaskSubtasksSectionProps) {
  const { t, locale } = useI18n();
  const [newSubtask, setNewSubtask] = useState("");
  const [newAssigneeId, setNewAssigneeId] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    const ok = await onAddSubtask({
      title: newSubtask.trim(),
      assigneeId: newAssigneeId || null,
      dueDate: newDueDate || null,
    });
    if (ok) {
      setNewSubtask("");
      setNewAssigneeId("");
      setNewDueDate("");
    }
  }

  return (
    <div className="space-y-2.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
        <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
        {t.task.subtasks.title} ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
      </h4>

      <div className="space-y-1.5">
        {subtasks.map((sub) => {
          const overdue = isSubtaskOverdue(sub.dueDate, sub.completed);
          return (
            <div
              key={sub.id}
              className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100/90 dark:bg-[#18181b]/70 dark:hover:bg-[#18181b] border border-slate-200/80 dark:border-white/[0.08] text-sm transition"
            >
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => onToggleSubtask(sub)}
                className="flex-1 min-w-[160px] flex items-center gap-2.5 text-left cursor-pointer"
              >
                {sub.completed ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />
                )}
                <span
                  className={
                    sub.completed
                      ? "line-through text-slate-400 dark:text-zinc-500 text-[13px]"
                      : "text-slate-800 dark:text-zinc-200 text-[13px]"
                  }
                >
                  {sub.title}
                </span>
              </button>

              {/* Metadata nhanh: Người phụ trách & Hạn chót của subtask */}
              <div className="flex items-center gap-1.5 shrink-0">
                {canEdit ? (
                  <>
                    <label className="sr-only" htmlFor={`sub-assignee-${sub.id}`}>
                      {t.task.assigneeLabel}
                    </label>
                    <select
                      id={`sub-assignee-${sub.id}`}
                      value={sub.assigneeId ?? ""}
                      onChange={(e) =>
                        void onUpdateSubtask(sub.id, {
                          assigneeId: e.target.value || null,
                        })
                      }
                      title={t.task.assigneeLabel}
                      className="h-6 max-w-[112px] rounded-md bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-1.5 text-[11px] text-slate-700 dark:text-zinc-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      <option value="">{t.common.unassigned}</option>
                      {members.map((m) => (
                        <option key={m.user.id} value={m.user.id}>
                          {m.user.name}
                        </option>
                      ))}
                    </select>

                    <label className="sr-only" htmlFor={`sub-due-${sub.id}`}>
                      {t.task.dueDateLabel}
                    </label>
                    <input
                      id={`sub-due-${sub.id}`}
                      type="date"
                      value={toDateInputValue(sub.dueDate)}
                      onChange={(e) =>
                        void onUpdateSubtask(sub.id, {
                          dueDate: e.target.value || null,
                        })
                      }
                      title={t.task.dueDateLabel}
                      className={cn(
                        "h-6 w-[114px] rounded-md bg-white dark:bg-[#111114] border px-1.5 text-[11px] tabular-nums focus:outline-none focus:border-indigo-500",
                        overdue
                          ? "border-rose-400/80 text-rose-600 dark:text-rose-400 font-medium"
                          : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300"
                      )}
                    />
                  </>
                ) : (
                  <>
                    {sub.assignee && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-zinc-300">
                        <User className="w-2.5 h-2.5" aria-hidden="true" />
                        {sub.assignee.name}
                      </span>
                    )}
                    {sub.dueDate && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded tabular-nums",
                          overdue
                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 font-medium"
                            : "bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-zinc-300"
                        )}
                      >
                        <Calendar className="w-2.5 h-2.5" aria-hidden="true" />
                        {formatDateShort(sub.dueDate, locale)}
                      </span>
                    )}
                  </>
                )}

                {canEdit && (
                  <button
                    type="button"
                    aria-label={`${t.common.delete} ${sub.title}`}
                    onClick={() => onDeleteSubtask(sub.id)}
                    className="p-1 rounded text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {canEdit && (
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <input
            value={newSubtask}
            onChange={(e) => setNewSubtask(e.target.value)}
            placeholder={t.task.subtasks.addPlaceholder}
            className="flex-1 min-w-[160px] text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus:border-indigo-500"
          />
          <select
            aria-label={t.task.assigneeLabel}
            value={newAssigneeId}
            onChange={(e) => setNewAssigneeId(e.target.value)}
            className="text-xs px-2 py-2 rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-white/10 focus:outline-none focus:border-indigo-500 max-w-[130px]"
          >
            <option value="">{t.common.unassigned}</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label={t.task.dueDateLabel}
            value={newDueDate}
            onChange={(e) => setNewDueDate(e.target.value)}
            className="text-xs px-2 py-2 rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-white/10 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-zinc-100 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> {t.common.add}
          </button>
        </form>
      )}
    </div>
  );
}
