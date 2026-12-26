"use client";

import { useState } from "react";
import { CheckSquare, Plus, Square, Trash2 } from "lucide-react";
import { SubtaskItem } from "@/types/app";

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
  const [newSubtask, setNewSubtask] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    const ok = await onAddSubtask(newSubtask.trim());
    if (ok) setNewSubtask("");
  }

  return (
    <div className="space-y-2.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
        <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
        Công việc con ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
      </h4>

      <div className="space-y-1.5">
        {subtasks.map((sub) => (
          <div
            key={sub.id}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800/70 text-sm transition"
          >
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => onToggleSubtask(sub)}
              className="flex-1 flex items-center gap-2.5 text-left cursor-pointer"
            >
              {sub.completed ? (
                <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-zinc-500 shrink-0" />
              )}
              <span
                className={
                  sub.completed ? "line-through text-zinc-500" : "text-zinc-200"
                }
              >
                {sub.title}
              </span>
            </button>
            {canEdit && (
              <button
                type="button"
                aria-label={`Xóa công việc con ${sub.title}`}
                onClick={() => onDeleteSubtask(sub.id)}
                className="p-1 rounded text-zinc-500 hover:text-rose-400 cursor-pointer"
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
            placeholder="Thêm bước nhỏ mới..."
            className="flex-1 text-xs px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 focus:outline-none focus:border-teal-500"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Thêm
          </button>
        </form>
      )}
    </div>
  );
}
