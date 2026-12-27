"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { PRIORITY_META, SprintItem, TaskItem } from "@/types/app";
import { buildCalendarMonthDays } from "@/lib/calendar";
import { cn, formatDateShort, isTaskOverdue } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";

interface CalendarViewProps {
  tasks: TaskItem[];
  sprints: SprintItem[];
  canEdit: boolean;
  onSelectTask: (task: TaskItem) => void;
  onQuickCreateForDate: (dateKey: string) => void;
  onRescheduleTask?: (taskId: string, newDateKey: string) => Promise<void> | void;
}

// Chế độ xem Lịch tháng chuẩn SaaS hiển thị hạn chót công việc & mốc thời gian Sprint
export function CalendarView({
  tasks,
  sprints,
  canEdit,
  onSelectTask,
  onQuickCreateForDate,
  onRescheduleTask,
}: CalendarViewProps) {
  const { t, locale } = useI18n();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTargetDate, setDropTargetDate] = useState<string | null>(null);

  const monthHeading = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
        month: "long",
        year: "numeric",
      }).format(new Date(viewYear, viewMonth, 1)),
    [locale, viewYear, viewMonth]
  );

  const cells = useMemo(
    () => buildCalendarMonthDays(viewYear, viewMonth, tasks),
    [viewYear, viewMonth, tasks]
  );

  // Lọc các Sprint có mốc thời gian giao với tháng đang xem
  const monthSprints = useMemo(() => {
    const monthStart = new Date(viewYear, viewMonth, 1).getTime();
    const monthEnd = new Date(viewYear, viewMonth + 1, 0, 23, 59, 59).getTime();
    return sprints.filter((sp) => {
      if (!sp.startDate && !sp.endDate) return false;
      const start = sp.startDate ? new Date(sp.startDate).getTime() : monthStart;
      const end = sp.endDate ? new Date(sp.endDate).getTime() : monthEnd;
      return start <= monthEnd && end >= monthStart;
    });
  }, [sprints, viewYear, viewMonth]);

  const unscheduledCount = useMemo(
    () => tasks.filter((t) => !t.dueDate).length,
    [tasks]
  );

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function goToday() {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }

  return (
    <div className="space-y-4">
      {/* Thanh điều khiển tháng và tóm tắt Sprint */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays
              className="w-5 h-5 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold capitalize text-slate-900 dark:text-zinc-100">
              {monthHeading}
            </h2>
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] p-0.5">
            <button
              type="button"
              aria-label={t.board.calendar.prevMonth}
              onClick={goPrevMonth}
              className="p-1.5 rounded-md text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-md cursor-pointer"
            >
              {t.common.today}
            </button>
            <button
              type="button"
              aria-label={t.board.calendar.nextMonth}
              onClick={goNextMonth}
              className="p-1.5 rounded-md text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
          {canEdit && onRescheduleTask && (
            <span className="px-2.5 py-1 rounded-full bg-indigo-50/80 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/25 text-indigo-700 dark:text-indigo-300">
              {t.board.calendar.dragHint}
            </span>
          )}
          {unscheduledCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 tabular-nums">
              {unscheduledCount} {t.board.calendar.noDueDate}
            </span>
          )}
        </div>
      </div>

      {/* Dải mốc Sprint trong tháng */}
      {monthSprints.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {monthSprints.map((sp) => (
            <div
              key={sp.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 text-xs"
            >
              <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                {sp.name}
              </span>
              <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
                {sp.startDate ? formatDateShort(sp.startDate, locale) : "?"} →{" "}
                {sp.endDate ? formatDateShort(sp.endDate, locale) : "?"}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Lưới lịch Thứ 2 -> Chủ nhật */}
      <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] overflow-hidden shadow-xs">
        <div className="grid grid-cols-7 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03]">
          {t.board.calendar.weekdays.map((day) => (
            <div
              key={day}
              className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/70 dark:divide-white/[0.06]">
          {cells.map((cell) => {
            const isDropTarget = dropTargetDate === cell.dateKey;
            return (
              <div
                key={cell.dateKey}
                onDragOver={(e) => {
                  if (!canEdit || !onRescheduleTask) return;
                  e.preventDefault();
                  if (dropTargetDate !== cell.dateKey) {
                    setDropTargetDate(cell.dateKey);
                  }
                }}
                onDragLeave={() => {
                  if (dropTargetDate === cell.dateKey) {
                    setDropTargetDate(null);
                  }
                }}
                onDrop={(e) => {
                  if (!canEdit || !onRescheduleTask) return;
                  e.preventDefault();
                  const taskId =
                    e.dataTransfer.getData("text/plain") || draggedTaskId;
                  setDropTargetDate(null);
                  setDraggedTaskId(null);
                  if (taskId) {
                    void onRescheduleTask(taskId, cell.dateKey);
                  }
                }}
                className={cn(
                  "group min-h-[118px] p-2 flex flex-col gap-1.5 transition-colors",
                  !cell.isCurrentMonth &&
                    "bg-slate-50/70 dark:bg-black/25 text-slate-400 dark:text-zinc-600",
                  cell.isToday &&
                    "bg-indigo-50/50 dark:bg-indigo-500/[0.07]",
                  isDropTarget &&
                    "ring-2 ring-inset ring-indigo-500 bg-indigo-100/70 dark:bg-indigo-500/20"
                )}
              >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium tabular-nums",
                    cell.isToday
                      ? "bg-indigo-600 text-white font-semibold shadow-xs"
                      : cell.isCurrentMonth
                        ? "text-slate-700 dark:text-zinc-200"
                        : "text-slate-400 dark:text-zinc-600"
                  )}
                >
                  {cell.dayNumber}
                </span>

                {canEdit && (
                  <button
                    type="button"
                    aria-label={`${t.board.addTaskHere} ${cell.dateKey}`}
                    onClick={() => onQuickCreateForDate(cell.dateKey)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md text-slate-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-opacity cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="space-y-1 flex-1 overflow-y-auto max-h-28">
                {cell.tasks.map((task) => {
                  const overdue = isTaskOverdue(task.dueDate, task.status);
                  const isDone = task.status === "DONE";
                  return (
                    <button
                      key={task.id}
                      type="button"
                      draggable={Boolean(canEdit && onRescheduleTask)}
                      onDragStart={(e) => {
                        if (!canEdit || !onRescheduleTask) return;
                        setDraggedTaskId(task.id);
                        e.dataTransfer.setData("text/plain", task.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDropTargetDate(null);
                      }}
                      onClick={() => onSelectTask(task)}
                      title={`${task.code}: ${task.title}`}
                      className={cn(
                        "w-full text-left px-1.5 py-1 rounded-md border text-[11px] leading-tight truncate transition cursor-pointer",
                        draggedTaskId === task.id && "opacity-50",
                        isDone
                          ? "bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25 text-slate-500 dark:text-zinc-400 line-through"
                          : overdue
                            ? "bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 font-medium"
                            : cn(
                                "hover:brightness-95 dark:hover:brightness-110",
                                PRIORITY_META[task.priority].badgeClass
                              )
                      )}
                    >
                      <span className="font-mono text-[10px] mr-1 opacity-80">
                        {task.code}
                      </span>
                      <span>{task.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
