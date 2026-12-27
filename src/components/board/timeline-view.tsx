"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  GanttChart,
} from "lucide-react";
import {
  PRIORITY_META,
  TaskItem,
} from "@/types/app";
import {
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getIssueTypeMeta,
  getStatusMeta,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
} from "@/lib/project-schema";
import { cn, formatDateShort, isTaskOverdue } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";

interface TimelineViewProps {
  tasks: TaskItem[];
  statuses?: ProjectStatusConfig[];
  issueTypes?: ProjectIssueTypeConfig[];
  onSelectTask: (task: TaskItem) => void;
}

type ZoomDays = 14 | 30 | 60;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Góc nhìn Timeline / Gantt ngang hiển thị khoảng thời gian Start Date -> Due Date
export function TimelineView({
  tasks,
  statuses = DEFAULT_PROJECT_STATUSES,
  issueTypes = DEFAULT_PROJECT_ISSUE_TYPES,
  onSelectTask,
}: TimelineViewProps) {
  const { t, locale, getPriorityLabel } = useI18n();
  const [zoomDays, setZoomDays] = useState<ZoomDays>(30);
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const today = startOfDay(new Date());
    return new Date(today.getTime() - 4 * 86_400_000);
  });

  const days = useMemo(() => {
    return Array.from({ length: zoomDays }, (_, idx) => {
      return new Date(anchorDate.getTime() + idx * 86_400_000);
    });
  }, [anchorDate, zoomDays]);

  const rangeStartMs = days[0].getTime();
  const rangeTotalMs = zoomDays * 86_400_000;
  const todayMs = startOfDay(new Date()).getTime();
  const todayPercent =
    todayMs >= rangeStartMs && todayMs <= rangeStartMs + rangeTotalMs
      ? ((todayMs - rangeStartMs) / rangeTotalMs) * 100
      : null;

  const { scheduledTasks, unscheduledTasks } = useMemo(() => {
    const scheduled: Array<{
      task: TaskItem;
      startMs: number;
      endMs: number;
    }> = [];
    const unscheduled: TaskItem[] = [];

    for (const t of tasks) {
      if (!t.startDate && !t.dueDate) {
        unscheduled.push(t);
        continue;
      }
      const start = t.startDate
        ? startOfDay(new Date(t.startDate)).getTime()
        : startOfDay(new Date(t.dueDate!)).getTime() - 2 * 86_400_000;
      const end = t.dueDate
        ? startOfDay(new Date(t.dueDate)).getTime() + 86_400_000
        : start + 3 * 86_400_000;

      scheduled.push({
        task: t,
        startMs: Math.min(start, end - 86_400_000),
        endMs: Math.max(end, start + 86_400_000),
      });
    }

    scheduled.sort((a, b) => a.startMs - b.startMs);
    return { scheduledTasks: scheduled, unscheduledTasks: unscheduled };
  }, [tasks]);

  function shiftRange(deltaDays: number) {
    setAnchorDate((prev) => new Date(prev.getTime() + deltaDays * 86_400_000));
  }

  function jumpToToday() {
    const today = startOfDay(new Date());
    setAnchorDate(new Date(today.getTime() - 4 * 86_400_000));
  }

  return (
    <div className="space-y-5">
      {/* Thanh điều khiển trục thời gian */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GanttChart className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            {t.board.timeline.title} ({scheduledTasks.length})
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] p-0.5 text-xs">
            {([14, 30, 60] as ZoomDays[]).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoomDays(z)}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                  zoomDays === z
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                )}
              >
                {z === 14
                  ? `2 ${t.board.timeline.zoomWeek}`
                  : z === 30
                  ? `1 ${t.board.timeline.zoomMonth}`
                  : `2 ${t.board.timeline.zoomMonth}`}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-label={t.board.calendar.prevMonth}
              onClick={() => shiftRange(-7)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-xs font-medium cursor-pointer"
            >
              {t.board.timeline.jumpToday}
            </button>
            <button
              type="button"
              aria-label={t.board.calendar.nextMonth}
              onClick={() => shiftRange(7)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Bảng Gantt chính */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] overflow-x-auto shadow-xs">
        <div className="min-w-[820px]">
          {/* Hàng tiêu đề ngày */}
          <div className="grid grid-cols-12 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#141418] text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            <div className="col-span-4 px-4 py-2 border-r border-slate-200/80 dark:border-white/[0.08]">
              {t.board.timeline.taskColumn}
            </div>
            <div className="col-span-8 flex relative">
              {days.map((d, i) => {
                const showLabel =
                  zoomDays === 14 || i % (zoomDays === 30 ? 3 : 6) === 0;
                const isToday = d.getTime() === todayMs;
                return (
                  <div
                    key={d.toISOString()}
                    style={{ width: `${100 / zoomDays}%` }}
                    className={cn(
                      "py-2.5 text-center border-r border-slate-200/40 dark:border-white/[0.04] text-[10px] tabular-nums",
                      isToday && "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold"
                    )}
                  >
                    {showLabel ? `${d.getDate()}/${d.getMonth() + 1}` : ""}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Các hàng công việc */}
          {scheduledTasks.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
              {t.board.timeline.noScheduledTasks} {t.board.timeline.noScheduledDesc}
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              {scheduledTasks.map(({ task, startMs, endMs }) => {
                const clampedStart = Math.max(startMs, rangeStartMs);
                const clampedEnd = Math.min(endMs, rangeStartMs + rangeTotalMs);
                const isVisible = clampedEnd > clampedStart;
                const leftPct = ((clampedStart - rangeStartMs) / rangeTotalMs) * 100;
                const widthPct = Math.max(
                  2.5,
                  ((clampedEnd - clampedStart) / rangeTotalMs) * 100
                );
                const overdue = isTaskOverdue(task.dueDate, task.status, statuses);
                const typeMeta = getIssueTypeMeta(task.type ?? "TASK", issueTypes);
                const statusMeta = getStatusMeta(task.status, statuses);

                return (
                  <div
                    key={task.id}
                    className="grid grid-cols-12 items-center hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="col-span-4 px-4 py-2.5 text-left border-r border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 min-w-0 cursor-pointer"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={cn(
                            "text-[9px] font-semibold px-1.5 py-0.5 rounded border shrink-0",
                            typeMeta.badgeClass
                          )}
                        >
                          {typeMeta.shortLabel}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 shrink-0">
                          {task.code}
                        </span>
                        <span className="text-xs font-medium text-slate-800 dark:text-zinc-200 truncate">
                          {task.title}
                        </span>
                      </div>
                      {overdue && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-rose-500 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <div className="col-span-8 relative h-10 flex items-center">
                      {/* Vạch dọc Hôm nay */}
                      {todayPercent !== null && (
                        <div
                          aria-hidden="true"
                          style={{ left: `${todayPercent}%` }}
                          className="absolute top-0 bottom-0 w-px bg-rose-500/70 z-10 pointer-events-none"
                        />
                      )}

                      {isVisible ? (
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          title={`${task.code}: ${task.title} (${task.startDate ? formatDateShort(task.startDate, locale) : "?"} → ${task.dueDate ? formatDateShort(task.dueDate, locale) : "?"})`}
                          style={{
                            left: `${leftPct}%`,
                            width: `${Math.min(100 - leftPct, widthPct)}%`,
                          }}
                          className={cn(
                            "absolute h-6 rounded-md px-2 text-[11px] font-medium flex items-center gap-1.5 shadow-xs truncate cursor-pointer hover:brightness-110 transition",
                            statusMeta.barClass,
                            overdue && "ring-2 ring-rose-500/70"
                          )}
                        >
                          <span className="truncate">{task.title}</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 dark:text-zinc-600 pl-3 italic">
                          {locale === "vi" ? "Ngoài khung thời gian" : "Outside visible range"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Danh sách công việc chưa đặt lịch */}
      {unscheduledTasks.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#141418] p-3.5 space-y-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            {t.board.calendar.unscheduled} ({unscheduledTasks.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {unscheduledTasks.slice(0, 12).map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => onSelectTask(task)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 hover:border-indigo-400 text-xs text-slate-700 dark:text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                  {task.code}
                </span>
                <span className="truncate max-w-[180px]">{task.title}</span>
                <span
                  className={cn(
                    "text-[9px] px-1.5 py-0.5 rounded-full border",
                    PRIORITY_META[task.priority].badgeClass
                  )}
                >
                  {getPriorityLabel(task.priority)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
