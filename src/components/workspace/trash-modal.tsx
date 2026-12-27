"use client";

import { useEffect, useState } from "react";
import { Loader2, RotateCcw, Trash2, X } from "lucide-react";
import { TaskItem } from "@/types/app";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/components/providers/i18n-provider";

interface TrashModalProps {
  open: boolean;
  projectId: string;
  projectName: string;
  canEdit: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onRestored: () => Promise<void>;
}

// Hộp thoại Thùng rác (Soft Delete 30 ngày): cho phép khôi phục hoặc xóa vĩnh viễn công việc
export function TrashModal({
  open,
  projectId,
  projectName,
  canEdit,
  isAdmin,
  onClose,
  onRestored,
}: TrashModalProps) {
  const { showToast } = useToast();
  const { t, locale, formatDateTime } = useI18n();
  const [items, setItems] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !projectId) return;
    let cancelled = false;

    async function loadTrash() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/tasks?projectId=${encodeURIComponent(projectId)}&trash=1`
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { tasks?: TaskItem[] };
        if (!cancelled) setItems(data.tasks ?? []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadTrash();
    return () => {
      cancelled = true;
    };
  }, [open, projectId]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleRestore(task: TaskItem) {
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}/restore`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? t.common.unknownError, "error");
        return;
      }
      setItems((prev) => prev.filter((i) => i.id !== task.id));
      showToast(
        locale === "vi" ? `Đã khôi phục ${task.code} về Board` : `Restored ${task.code}`,
        "success"
      );
      await onRestored();
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDelete(task: TaskItem) {
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}?permanent=1`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? t.common.unknownError, "error");
        return;
      }
      setItems((prev) => prev.filter((i) => i.id !== task.id));
      showToast(
        locale === "vi" ? `Đã xóa vĩnh viễn ${task.code}` : `Permanently deleted ${task.code}`,
        "info"
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trash-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[82vh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="trash-modal-title" className="text-sm font-semibold">
                {t.modals.trashTitle} — {projectName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {locale === "vi"
                  ? "Công việc đã xóa mềm vẫn giữ nguyên Subtasks, Comments và Worklog để khôi phục"
                  : "Soft-deleted tasks preserve subtasks, comments, and worklogs for restoration."}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {t.common.loading}
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
              {t.modals.trashEmpty}
            </div>
          ) : (
            items.map((task) => {
              const isBusy = busyId === task.id;
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b]/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                        {task.code}
                      </span>
                      <span className="text-xs font-medium text-slate-900 dark:text-zinc-100 truncate">
                        {task.title}
                      </span>
                    </div>
                    {task.deletedAt && (
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {formatDateTime(task.deletedAt)}
                      </p>
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRestore(task)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        {t.modals.restore}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handlePermanentDelete(task)}
                          title={t.modals.deleteForever}
                          aria-label={t.modals.deleteForever}
                          className="p-1.5 rounded-lg border border-rose-300 dark:border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
