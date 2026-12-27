"use client";

import { useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertTriangle, Calendar, CheckSquare, MessageSquare, Paperclip, Plus } from "lucide-react";
import {
  PRIORITY_META,
  TaskItem,
  TaskStatusType,
} from "@/types/app";
import {
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getIssueTypeMeta,
  isCompletedStatus,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
  SCHEMA_COLOR_META,
} from "@/lib/project-schema";
import { cn, formatDateShort, isTaskOverdue } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";

interface KanbanBoardProps {
  tasks: TaskItem[];
  canEdit: boolean;
  statuses?: ProjectStatusConfig[];
  issueTypes?: ProjectIssueTypeConfig[];
  wipLimitInProgress?: number | null;
  onSelectTask: (task: TaskItem) => void;
  onReorderTasks: (
    updates: Array<{ id: string; status: TaskStatusType; position: number }>
  ) => Promise<void>;
  onQuickCreate: (status: TaskStatusType) => void;
}

// Thẻ công việc có thể kéo-thả
function SortableTaskCard({
  task,
  canEdit,
  statuses,
  issueTypes,
  onSelect,
}: {
  task: TaskItem;
  canEdit: boolean;
  statuses: ProjectStatusConfig[];
  issueTypes: ProjectIssueTypeConfig[];
  onSelect: () => void;
}) {
  const { t, locale, getPriorityLabel } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: task.id,
      disabled: !canEdit,
      data: { task },
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;
  const overdue = isTaskOverdue(task.dueDate, task.status, statuses);
  const typeMeta = getIssueTypeMeta(task.type ?? "TASK", issueTypes);
  const isBlocked =
    (task.incomingLinks ?? []).some(
      (l) => l.type === "BLOCKS" && l.sourceTask && !isCompletedStatus(l.sourceTask.status, statuses)
    ) ||
    (task.outgoingLinks ?? []).some(
      (l) => l.type === "IS_BLOCKED_BY" && l.targetTask && !isCompletedStatus(l.targetTask.status, statuses)
    );

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "group rounded-lg border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#18181b] p-2.5 shadow-2xs hover:border-indigo-400/70 dark:hover:border-indigo-500/50 hover:shadow-sm tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 select-none",
        canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        isDragging && "opacity-35"
      )}
    >
      <div className="flex items-center justify-between gap-1.5 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={cn(
              "text-[9px] font-semibold px-1 py-0.5 rounded border",
              typeMeta.badgeClass
            )}
          >
            {typeMeta.shortLabel}
          </span>
          <span className="font-mono text-[10.5px] text-slate-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
            {task.code}
          </span>
          {isBlocked && (
            <span
              title={t.board.blockedBadge}
              className="inline-flex items-center gap-0.5 text-[9.5px] px-1 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
            >
              <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
              {t.board.blockedBadge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {task.storyPoints !== null && task.storyPoints !== undefined && (
            <span
              title={t.task.storyPointsLabel}
              className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-500/25 tabular-nums"
            >
              {task.storyPoints}p
            </span>
          )}
          <span
            className={cn(
              "text-[10px] font-medium px-1.5 py-0.5 rounded-full border",
              PRIORITY_META[task.priority].badgeClass
            )}
          >
            {getPriorityLabel(task.priority)}
          </span>
        </div>
      </div>

      <h4 className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 leading-snug line-clamp-2 mb-1.5 text-pretty">
        {task.title}
      </h4>

      {(task.epic || task.labels.length > 0) && (
        <div className="flex flex-wrap gap-1 mb-2">
          {task.epic && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/25 truncate max-w-[120px]">
              {task.epic.code}
            </span>
          )}
          {task.labels.slice(0, 3).map((label) => (
            <span
              key={label}
              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300"
            >
              {label}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-zinc-800/70 text-[11px] text-slate-500 dark:text-zinc-400">
        <div className="flex items-center gap-2.5 tabular-nums">
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="w-3 h-3" aria-hidden="true" />
              {completedSubtasks}/{task.subtasks.length}
            </span>
          )}
          {(task._count?.comments ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="w-3 h-3" aria-hidden="true" />
              {task._count?.comments}
            </span>
          )}
          {(task._count?.attachments ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1">
              <Paperclip className="w-3 h-3" aria-hidden="true" />
              {task._count?.attachments}
            </span>
          )}
          {task.dueDate && (
            <span
              title={overdue ? t.filter.overdueOnly : t.task.dueDateLabel}
              className={cn(
                "inline-flex items-center gap-1 px-1 py-0.5 rounded",
                overdue
                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 font-medium"
                  : "text-slate-500 dark:text-zinc-400"
              )}
            >
              <Calendar className="w-3 h-3" aria-hidden="true" />
              {formatDateShort(task.dueDate, locale)}
            </span>
          )}
        </div>

        {task.assignee ? (
          <div className="flex items-center gap-1.5" title={task.assignee.name}>
            <img
              src={
                task.assignee.avatarUrl ??
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                  task.assignee.name
                )}`
              }
              alt={task.assignee.name}
              width={18}
              height={18}
              loading="lazy"
              decoding="async"
              className="w-4.5 h-4.5 rounded-full bg-slate-200 dark:bg-zinc-800"
            />
          </div>
        ) : (
          <span className="text-[10.5px] text-slate-400 dark:text-zinc-500/70">
            {t.common.unassigned}
          </span>
        )}
      </div>
    </div>
  );
}

// Cột trạng thái nhận thả thẻ
function KanbanColumn({
  column,
  tasks,
  statuses,
  issueTypes,
  wipLimit,
  canEdit,
  onSelectTask,
  onQuickCreate,
}: {
  column: { id: string; label: string; dotColor: string };
  tasks: TaskItem[];
  statuses: ProjectStatusConfig[];
  issueTypes: ProjectIssueTypeConfig[];
  wipLimit?: number | null;
  canEdit: boolean;
  onSelectTask: (task: TaskItem) => void;
  onQuickCreate: (status: TaskStatusType) => void;
}) {
  const { t, getStatusLabel } = useI18n();
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
  });
  const isOverWip = Boolean(wipLimit && tasks.length > wipLimit);
  const displayLabel = getStatusLabel(column.id, column.label);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col rounded-xl border bg-slate-100/70 dark:bg-[#111114] p-2.5 min-h-[540px] w-[272px] shrink-0 lg:w-auto lg:flex-1 transition-colors",
        isOverWip
          ? "border-amber-400/80 dark:border-amber-500/50 bg-amber-50/40 dark:bg-amber-500/[0.05]"
          : "border-slate-200/80 dark:border-white/[0.08]",
        isOver && "border-indigo-500/60 bg-indigo-50/80 dark:bg-indigo-500/[0.08]"
      )}
    >
      <div className="flex items-center justify-between px-1 mb-2">
        <div className="flex items-center gap-1.5">
          <span className={cn("w-2 h-2 rounded-full", column.dotColor)} aria-hidden="true" />
          <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
            {displayLabel}
          </h3>
          <span
            title={
              isOverWip
                ? `${t.board.wipLimitReached} (${tasks.length}/${wipLimit})`
                : wipLimit
                ? `${t.board.wipLimitLabel}: ${wipLimit}`
                : undefined
            }
            className={cn(
              "text-[10.5px] font-mono tabular-nums px-1.5 py-0.5 rounded border",
              isOverWip
                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/60 font-semibold"
                : "text-slate-600 dark:text-zinc-400 bg-white dark:bg-white/[0.06] border-slate-200/80 dark:border-white/[0.08]"
            )}
          >
            {wipLimit ? `${tasks.length}/${wipLimit}` : tasks.length}
          </span>
        </div>
        {canEdit && (
          <button
            type="button"
            aria-label={`${t.board.addTaskHere}: ${displayLabel}`}
            onClick={() => onQuickCreate(column.id)}
            title={t.board.addTaskHere}
            className="p-1 rounded-md text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-200/60 dark:hover:bg-zinc-800 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-2 flex-1">
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              canEdit={canEdit}
              statuses={statuses}
              issueTypes={issueTypes}
              onSelect={() => onSelectTask(task)}
            />
          ))}
          {tasks.length === 0 && (
            <div className="flex-1 flex items-center justify-center border border-dashed border-slate-300/80 dark:border-zinc-800 rounded-lg text-xs text-slate-400 dark:text-zinc-500 p-4 text-center">
              {t.board.emptyColumn}
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export function KanbanBoard({
  tasks,
  canEdit,
  statuses = DEFAULT_PROJECT_STATUSES,
  issueTypes = DEFAULT_PROJECT_ISSUE_TYPES,
  wipLimitInProgress = null,
  onSelectTask,
  onReorderTasks,
  onQuickCreate,
}: KanbanBoardProps) {
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const columns = statuses.map((s) => ({
    id: s.id,
    label: s.label,
    dotColor: SCHEMA_COLOR_META[s.color]?.dot ?? "bg-slate-400",
    wipLimit:
      s.wipLimit !== undefined
        ? s.wipLimit
        : s.id === "IN_PROGRESS"
        ? wipLimitInProgress
        : null,
  }));

  // Cấu hình cảm biến để phân biệt click mở chi tiết và kéo-thả
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  function handleDragStart(event: DragStartEvent) {
    const found = tasks.find((t) => t.id === event.active.id);
    if (found) setActiveTask(found);
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveTask(null);
    const { active, over } = event;
    if (!over || !canEdit) return;

    const taskId = String(active.id);
    const overId = String(over.id);

    // Xác định cột đích (thả trực tiếp vào cột hoặc thả lên 1 thẻ khác trong cột đó)
    let targetStatus: TaskStatusType | undefined;
    if (columns.some((c) => c.id === overId)) {
      targetStatus = overId;
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      targetStatus = overTask?.status;
    }

    const draggedTask = tasks.find((t) => t.id === taskId);
    if (!draggedTask || !targetStatus) return;

    // Kéo-thả sắp xếp thứ tự trong cùng một cột
    if (draggedTask.status === targetStatus) {
      if (taskId === overId) return;
      const colTasks = tasks.filter((t) => t.status === targetStatus);
      const oldIndex = colTasks.findIndex((t) => t.id === taskId);
      const newIndex = colTasks.findIndex((t) => t.id === overId);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;

      const reordered = arrayMove(colTasks, oldIndex, newIndex);
      await onReorderTasks(
        reordered.map((t, idx) => ({
          id: t.id,
          status: targetStatus,
          position: idx,
        }))
      );
      return;
    }

    // Chuyển sang cột mới và cập nhật lại vị trí các thẻ trong cột đích
    const targetTasks = tasks.filter((t) => t.status === targetStatus);
    const overIndex = targetTasks.findIndex((t) => t.id === overId);
    const insertIndex = overIndex >= 0 ? overIndex : targetTasks.length;
    const nextTargetTasks = [...targetTasks];
    nextTargetTasks.splice(insertIndex, 0, { ...draggedTask, status: targetStatus });

    await onReorderTasks(
      nextTargetTasks.map((t, idx) => ({
        id: t.id,
        status: targetStatus,
        position: idx,
      }))
    );
  }

  return (
    <DndContext
      id="lineflow-kanban-dnd"
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-3 overflow-x-auto pb-4">
        {columns.map((col) => (
          <KanbanColumn
            key={col.id}
            column={col}
            tasks={tasks.filter((t) => t.status === col.id)}
            statuses={statuses}
            issueTypes={issueTypes}
            wipLimit={col.wipLimit}
            canEdit={canEdit}
            onSelectTask={onSelectTask}
            onQuickCreate={onQuickCreate}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="rounded-xl border border-indigo-500/80 bg-white dark:bg-[#1c1c21] p-3.5 shadow-2xl w-72 opacity-95 rotate-1 scale-[1.02]">
            <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 mb-1 tabular-nums">
              {activeTask.code}
            </div>
            <div className="text-sm font-medium text-slate-900 dark:text-zinc-50">
              {activeTask.title}
            </div>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
