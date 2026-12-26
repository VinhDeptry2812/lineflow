"use client";

import { useState } from "react";
import { Link2, Trash2 } from "lucide-react";
import {
  TASK_LINK_META,
  TaskItem,
  TaskLinkItem,
  TaskLinkTypeValue,
} from "@/types/app";

interface TaskLinksSectionProps {
  outgoingLinks: TaskLinkItem[];
  incomingLinks: TaskLinkItem[];
  linkableTasks: TaskItem[];
  canEdit: boolean;
  onAddLink: (type: TaskLinkTypeValue, targetTaskId: string) => Promise<boolean>;
  onDeleteLink: (linkId: string) => Promise<void>;
}

// Khu vực quản lý liên kết phụ thuộc giữa các công việc (Blocks / Relates / Duplicates)
export function TaskLinksSection({
  outgoingLinks,
  incomingLinks,
  linkableTasks,
  canEdit,
  onAddLink,
  onDeleteLink,
}: TaskLinksSectionProps) {
  const [linkType, setLinkType] = useState<TaskLinkTypeValue>("BLOCKS");
  const [linkTargetId, setLinkTargetId] = useState<string>("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!linkTargetId) return;
    const ok = await onAddLink(linkType, linkTargetId);
    if (ok) setLinkTargetId("");
  }

  return (
    <div className="space-y-2.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
        <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
        Liên kết công việc ({outgoingLinks.length + incomingLinks.length})
      </h4>

      <div className="space-y-1.5">
        {outgoingLinks.map((lnk) => (
          <div
            key={lnk.id}
            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181b]/80 border border-slate-200/80 dark:border-white/[0.08] text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-medium">
                {TASK_LINK_META[lnk.type].label}
              </span>
              <span className="font-mono text-slate-500 dark:text-zinc-400">
                {lnk.targetTask?.code}
              </span>
              <span className="truncate text-slate-800 dark:text-zinc-200">
                {lnk.targetTask?.title}
              </span>
            </div>
            {canEdit && (
              <button
                type="button"
                aria-label="Xóa liên kết"
                onClick={() => onDeleteLink(lnk.id)}
                className="text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}

        {incomingLinks.map((lnk) => (
          <div
            key={lnk.id}
            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181b]/80 border border-slate-200/80 dark:border-white/[0.08] text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-medium">
                {TASK_LINK_META[lnk.type].inverseLabel}
              </span>
              <span className="font-mono text-slate-500 dark:text-zinc-400">
                {lnk.sourceTask?.code}
              </span>
              <span className="truncate text-slate-800 dark:text-zinc-200">
                {lnk.sourceTask?.title}
              </span>
            </div>
            {canEdit && (
              <button
                type="button"
                aria-label="Xóa liên kết"
                onClick={() => onDeleteLink(lnk.id)}
                className="text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>

      {canEdit && linkableTasks.length > 0 && (
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <select
            value={linkType}
            onChange={(e) => setLinkType(e.target.value as TaskLinkTypeValue)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-800 dark:text-zinc-100 border border-slate-200 dark:border-white/10"
          >
            {(Object.keys(TASK_LINK_META) as TaskLinkTypeValue[]).map((k) => (
              <option key={k} value={k}>
                {TASK_LINK_META[k].label}
              </option>
            ))}
          </select>
          <select
            value={linkTargetId}
            onChange={(e) => setLinkTargetId(e.target.value)}
            className="flex-1 min-w-[180px] text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-800 dark:text-zinc-100 border border-slate-200 dark:border-white/10"
          >
            <option value="">Chọn công việc liên kết…</option>
            {linkableTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.title}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!linkTargetId}
            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-zinc-100 disabled:opacity-40 text-xs font-medium cursor-pointer"
          >
            Liên kết
          </button>
        </form>
      )}
    </div>
  );
}
