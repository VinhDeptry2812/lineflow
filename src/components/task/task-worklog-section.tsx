"use client";

import { useEffect, useState } from "react";
import { Clock, Loader2, Play, Plus, Square, Trash2 } from "lucide-react";
import { WorklogItem } from "@/types/app";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  clearActiveTimer,
  formatTimerSeconds,
  getActiveTimer,
  startActiveTimer,
  subscribeActiveTimer,
} from "@/lib/worklog-timer";

interface TaskWorklogSectionProps {
  taskId: string;
  taskCode: string;
  taskTitle: string;
  estimatedHours: number | null;
  currentUserId: string;
  isAdmin: boolean;
  canEdit: boolean;
  onChanged: () => Promise<void>;
}

// Khu vực Time Tracking gọn nhẹ: thanh tiến độ Đã làm / Ước lượng, Timer bền vững qua localStorage & Nhật ký Worklog
export function TaskWorklogSection({
  taskId,
  taskCode,
  taskTitle,
  estimatedHours,
  currentUserId,
  isAdmin,
  canEdit,
  onChanged,
}: TaskWorklogSectionProps) {
  const { showToast } = useToast();
  const { t, locale } = useI18n();
  const [worklogs, setWorklogs] = useState<WorklogItem[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [hoursInput, setHoursInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  // Bộ đếm thời gian bền vững (đồng bộ qua localStorage & Topbar)
  const [timerStartedAt, setTimerStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Khôi phục và lắng nghe trạng thái timer cho task hiện tại
  useEffect(() => {
    const syncFromStorage = () => {
      const active = getActiveTimer();
      if (active && active.taskId === taskId) {
        setTimerStartedAt(active.startedAt);
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - active.startedAt) / 1000)));
      } else {
        setTimerStartedAt(null);
        setElapsedSeconds(0);
      }
    };
    syncFromStorage();
    return subscribeActiveTimer((active) => {
      if (active && active.taskId === taskId) {
        setTimerStartedAt(active.startedAt);
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - active.startedAt) / 1000)));
      } else {
        setTimerStartedAt(null);
        setElapsedSeconds(0);
      }
    });
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/tasks/${taskId}/worklogs`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          worklogs?: WorklogItem[];
          totalLoggedHours?: number;
        };
        if (cancelled) return;
        setWorklogs(data.worklogs ?? []);
        setTotalHours(data.totalLoggedHours ?? 0);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  useEffect(() => {
    if (!timerStartedAt) return;
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - timerStartedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerStartedAt]);

  function formatTimer(sec: number) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  }

  async function saveWorklog(hours: number, note: string) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/worklogs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours, note }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }
      if (data.worklog) {
        setWorklogs((prev) => [data.worklog, ...prev]);
        setTotalHours((prev) => Math.round((prev + data.worklog.hours) * 100) / 100);
        setHoursInput("");
        setNoteInput("");
        showToast(
          locale === "vi"
            ? `Đã ghi nhận ${data.worklog.hours} giờ`
            : `Logged ${data.worklog.hours}h`,
          "success"
        );
        await onChanged();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStopTimer() {
    if (!timerStartedAt) return;
    const elapsedSec = Math.max(1, Math.floor((Date.now() - timerStartedAt) / 1000));
    clearActiveTimer();
    setTimerStartedAt(null);
    setElapsedSeconds(0);
    // Quy đổi sang giờ (tối thiểu 0.1 giờ = 6 phút)
    const hours = Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10);
    await saveWorklog(hours, `Timer (${formatTimerSeconds(elapsedSec)})`);
  }

  function handleStartTimer() {
    const now = Date.now();
    startActiveTimer({
      taskId,
      taskCode,
      taskTitle,
      startedAt: now,
    });
    setTimerStartedAt(now);
    setElapsedSeconds(0);
  }

  async function handleDelete(worklogId: string, hours: number) {
    const res = await fetch(
      `/api/tasks/${taskId}/worklogs?worklogId=${encodeURIComponent(worklogId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setWorklogs((prev) => prev.filter((w) => w.id !== worklogId));
      setTotalHours((prev) => Math.max(0, Math.round((prev - hours) * 100) / 100));
      await onChanged();
    }
  }

  const ratio =
    estimatedHours && estimatedHours > 0
      ? Math.min(100, Math.round((totalHours / estimatedHours) * 100))
      : 0;
  const isOverBudget = Boolean(estimatedHours && totalHours > estimatedHours);

  return (
    <div className="space-y-3 pt-4 border-t border-slate-200/80 dark:border-white/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
          {t.task.worklog.title}
        </h4>
        <span
          className={cn(
            "text-xs font-mono tabular-nums font-semibold",
            isOverBudget
              ? "text-rose-600 dark:text-rose-400"
              : "text-slate-700 dark:text-zinc-200"
          )}
        >
          {totalHours}h {estimatedHours ? `/ ${estimatedHours}h` : ""}
        </span>
      </div>

      {/* Thanh tiến độ thời gian */}
      {estimatedHours && estimatedHours > 0 && (
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              isOverBudget
                ? "bg-rose-500"
                : ratio >= 80
                ? "bg-amber-500"
                : "bg-indigo-500"
            )}
            style={{ width: `${ratio}%` }}
          />
        </div>
      )}

      {/* Bộ đếm Timer + Form nhập tay */}
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          {timerStartedAt ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleStopTimer()}
              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 tabular-nums cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" aria-hidden="true" />
              {locale === "vi" ? "Dừng" : "Stop"} ({formatTimer(elapsedSeconds)})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartTimer}
              className="px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              {locale === "vi" ? "Bấm giờ" : "Timer"}
            </button>
          )}

          <input
            type="number"
            step="0.25"
            min="0.1"
            max="24"
            aria-label={t.task.worklog.hoursPlaceholder}
            value={hoursInput}
            onChange={(e) => setHoursInput(e.target.value)}
            placeholder={t.task.worklog.hoursPlaceholder}
            className="w-24 rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          />
          <input
            type="text"
            aria-label={t.task.worklog.notePlaceholder}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={t.task.worklog.notePlaceholder}
            className="flex-1 min-w-[140px] rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          />
          <button
            type="button"
            disabled={submitting || !hoursInput || Number(hoursInput) < 0.1}
            onClick={() => void saveWorklog(Number(hoursInput), noteInput)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="w-3 h-3" aria-hidden="true" />
            )}
            {t.task.worklog.logBtn}
          </button>
        </div>
      )}

      {/* Danh sách bản ghi thời gian */}
      {loading ? (
        <p className="text-xs text-slate-400 dark:text-zinc-500">{t.common.loading}</p>
      ) : worklogs.length > 0 ? (
        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
          {worklogs.map((w) => {
            const canDelete = isAdmin || w.userId === currentUserId;
            return (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181b]/70 border border-slate-200/70 dark:border-white/[0.06] text-xs"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                    +{w.hours}h
                  </span>
                  <span className="text-slate-700 dark:text-zinc-200 font-medium shrink-0">
                    {w.user?.name ?? t.enums.roles.MEMBER}
                  </span>
                  {w.note && (
                    <span className="text-slate-500 dark:text-zinc-400 truncate">
                      — {w.note}
                    </span>
                  )}
                </div>
                {canDelete && (
                  <button
                    type="button"
                    aria-label={t.task.worklog.deleteEntry}
                    onClick={() => void handleDelete(w.id, w.hours)}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
