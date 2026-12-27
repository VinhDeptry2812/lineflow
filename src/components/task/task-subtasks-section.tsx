"use client";

import { useState } from "react";
import { CheckSquare, Plus, Square, Trash2 } from "lucide-react";
import { SubtaskItem } from "@/types/app";
import { useI18n } from "@/components/providers/i18n-provider";

interface TaskSubtasksSectionProps {
  subtasks: SubtaskItem[];
  canEdit: boolean;
  onToggleSubtask: (sub: SubtaskItem) => Promise<void>;
  onAddSubtask: (title: string) => Promise<boolean>;
  onDeleteSubtask: (subtaskId: string) => Promise<void>;
}

// Khu vực quản lý danh sách công việc con (Subtasks)
export function TaskSubtasksSection({
  subtasks,
  canEdit,
  onToggleSubtask,
  onAddSubtask,
  onDeleteSubtask,
}: TaskSubtasksSectionProps) {
  const { t } = useI18n();
  const [newSubtask, setNewSubtask] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    const ok = await onAddSubtask(newSubtask.trim());
    if (ok) setNewSubtask("");
  }

  return (
    <div className="space-y-2.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
        <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
        {t.task.subtasks.title} ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
      </h4>

      <div className="space-y-1.5">
        {subtasks.map((sub) => (
          <div
            key={sub.id}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100/90 dark:bg-[#18181b]/70 dark:hover:bg-[#18181b] border border-slate-200/80 dark:border-white/[0.08] text-sm transition"
          >
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => onToggleSubtask(sub)}
              className="flex-1 flex items-center gap-2.5 text-left cursor-pointer"
            >
              {sub.completed ? (
                <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />
              )}
              <span
                className={
                  sub.completed
                    ? "line-through text-slate-400 dark:text-zinc-500"
                    : "text-slate-800 dark:text-zinc-200"
                }
              >
                {sub.title}
              </span>
            </button>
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
        ))}
      </div>

      {canEdit && (
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            value={newSubtask}
            onChange={(e) => setNewSubtask(e.target.value)}
            placeholder={t.task.subtasks.addPlaceholder}
            className="flex-1 text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus:border-indigo-500"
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
