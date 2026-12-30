"use client";

import { Activity } from "lucide-react";
import {
  ActivityItem,
  IssueTypeValue,
  PRIORITY_META,
  SprintItem,
  STORY_POINTS_OPTIONS,
  TaskItem,
  TaskPriorityType,
  TaskStatusType,
  WorkspaceMemberItem,
} from "@/types/app";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  buildIssueTypeSelectOptions,
  buildStatusSelectOptions,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
} from "@/lib/project-schema";

export interface TaskDetailSidebarProps {
  task: TaskItem;
  canEdit: boolean;
  type: IssueTypeValue;
  setType: (v: IssueTypeValue) => void;
  status: TaskStatusType;
  setStatus: (v: TaskStatusType) => void;
  priority: TaskPriorityType;
  setPriority: (v: TaskPriorityType) => void;
  storyPoints: string;
  setStoryPoints: (v: string) => void;
  sprintId: string;
  setSprintId: (v: string) => void;
  epicId: string;
  setEpicId: (v: string) => void;
  assigneeId: string;
  setAssigneeId: (v: string) => void;
  estimatedHours: string;
  setEstimatedHours: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  statuses: ProjectStatusConfig[];
  issueTypes: ProjectIssueTypeConfig[];
  sprints: SprintItem[];
  epics: TaskItem[];
  members: WorkspaceMemberItem[];
  activities: ActivityItem[];
  legacySuffix: string;
  onSaveMain: (patch: Record<string, unknown>) => Promise<void>;
}

// Cột phải thuộc tính chi tiết & Nhật ký hoạt động tách từ TaskDetailModal
export function TaskDetailSidebar({
  task,
  canEdit,
  type,
  setType,
  status,
  setStatus,
  priority,
  setPriority,
  storyPoints,
  setStoryPoints,
  sprintId,
  setSprintId,
  epicId,
  setEpicId,
  assigneeId,
  setAssigneeId,
  estimatedHours,
  setEstimatedHours,
  startDate,
  setStartDate,
  dueDate,
  setDueDate,
  statuses,
  issueTypes,
  sprints,
  epics,
  members,
  activities,
  legacySuffix,
  onSaveMain,
}: TaskDetailSidebarProps) {
  const { t, locale, getStatusLabel, getPriorityLabel, getIssueTypeLabel } =
    useI18n();

  return (
    <div className="space-y-4 md:border-l md:border-slate-200/80 dark:md:border-white/[0.08] md:pl-5">
      <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
            {t.task.typeLabel}
          </label>
          <CustomSelect
            ariaLabel={t.task.typeLabel}
            disabled={!canEdit}
            value={type}
            onChange={(v) => {
              const val = v as IssueTypeValue;
              setType(val);
              void onSaveMain({ type: val });
            }}
            searchable={false}
            className="w-full"
            options={buildIssueTypeSelectOptions({
              issueTypes,
              currentType: type,
              getLabel: getIssueTypeLabel,
              legacySuffix,
            })}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
            {t.task.statusLabel}
          </label>
          <CustomSelect
            ariaLabel={t.task.statusLabel}
            disabled={!canEdit}
            value={status}
            onChange={(v) => {
              const val = v as TaskStatusType;
              setStatus(val);
              void onSaveMain({ status: val });
            }}
            searchable={false}
            className="w-full"
            options={buildStatusSelectOptions({
              statuses,
              currentStatus: status,
              getLabel: getStatusLabel,
              legacySuffix,
            })}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
            {t.task.priorityLabel}
          </label>
          <CustomSelect
            ariaLabel={t.task.priorityLabel}
            disabled={!canEdit}
            value={priority}
            onChange={(v) => {
              const val = v as TaskPriorityType;
              setPriority(val);
              void onSaveMain({ priority: val });
            }}
            searchable={false}
            className="w-full"
            options={(Object.keys(PRIORITY_META) as TaskPriorityType[]).map(
              (key) => ({
                value: key,
                label: getPriorityLabel(key),
                dotClass:
                  key === "URGENT"
                    ? "bg-rose-500"
                    : key === "HIGH"
                    ? "bg-amber-500"
                    : key === "MEDIUM"
                    ? "bg-indigo-500"
                    : "bg-slate-400",
              })
            )}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
            {t.task.storyPointsLabel}
          </label>
          <CustomSelect
            ariaLabel={t.task.storyPointsLabel}
            disabled={!canEdit}
            value={storyPoints}
            onChange={(val) => {
              setStoryPoints(val);
              void onSaveMain({ storyPoints: val ? Number(val) : null });
            }}
            searchable={false}
            className="w-full"
            options={[
              { value: "", label: t.common.none },
              ...STORY_POINTS_OPTIONS.map((pt) => ({
                value: String(pt),
                label: `${pt} ${t.common.points}`,
                badge: `${pt} SP`,
              })),
            ]}
          />
        </div>

        {type !== "EPIC" && (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.sprintLabel}
              </label>
              <CustomSelect
                ariaLabel={t.task.sprintLabel}
                disabled={!canEdit}
                value={sprintId}
                onChange={(val) => {
                  setSprintId(val);
                  void onSaveMain({ sprintId: val || null });
                }}
                searchable={sprints.length > 4}
                searchPlaceholder={t.common.search}
                className="w-full"
                options={[
                  { value: "", label: t.common.backlog },
                  ...sprints.map((s) => ({
                    value: s.id,
                    label: s.name,
                    badge: s.status,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.epicLabel}
              </label>
              <CustomSelect
                ariaLabel={t.task.epicLabel}
                disabled={!canEdit}
                value={epicId}
                onChange={(val) => {
                  setEpicId(val);
                  void onSaveMain({ epicId: val || null });
                }}
                searchable={epics.length > 4}
                searchPlaceholder={t.common.search}
                className="w-full"
                options={[
                  { value: "", label: t.common.none },
                  ...epics.map((ep) => ({
                    value: ep.id,
                    label: ep.title,
                    badge: ep.code,
                  })),
                ]}
              />
            </div>
          </>
        )}

        <div>
          <label
            htmlFor="detail-assignee"
            className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1"
          >
            {t.task.assigneeLabel}
          </label>
          <CustomSelect
            id="detail-assignee"
            ariaLabel={t.task.assigneeLabel}
            disabled={!canEdit}
            value={assigneeId}
            onChange={(val) => {
              setAssigneeId(val);
              void onSaveMain({ assigneeId: val || null });
            }}
            searchable={members.length > 4}
            searchPlaceholder={t.common.search}
            className="w-full"
            options={[
              { value: "", label: t.common.unassigned },
              ...members.map((m) => ({
                value: m.user.id,
                label: m.user.name,
                badge: m.role,
                avatarFallback: m.user.name.slice(0, 1).toUpperCase(),
              })),
            ]}
          />
        </div>

        <div>
          <label
            htmlFor="detail-estimated-hours"
            className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1"
          >
            {t.task.estimatedHoursLabel}
          </label>
          <input
            id="detail-estimated-hours"
            type="number"
            step="0.5"
            min="0"
            max="1000"
            disabled={!canEdit}
            value={estimatedHours}
            placeholder={locale === "vi" ? "Ví dụ: 8" : "e.g. 8"}
            onChange={(e) => setEstimatedHours(e.target.value)}
            onBlur={() => {
              const num = estimatedHours.trim() ? Number(estimatedHours) : null;
              if (num !== (task.estimatedHours ?? null)) {
                void onSaveMain({ estimatedHours: num });
              }
            }}
            className="w-full text-xs rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          />
        </div>

        <div>
          <label
            htmlFor="detail-start-date"
            className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1"
          >
            {t.task.startDateLabel}
          </label>
          <input
            id="detail-start-date"
            type="date"
            disabled={!canEdit}
            value={startDate}
            onChange={(e) => {
              const val = e.target.value;
              setStartDate(val);
              void onSaveMain({ startDate: val || null });
            }}
            className="w-full text-xs rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          />
        </div>

        <div>
          <label
            htmlFor="detail-due-date"
            className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1"
          >
            {t.task.dueDateLabel}
          </label>
          <input
            id="detail-due-date"
            type="date"
            disabled={!canEdit}
            value={dueDate}
            onChange={(e) => {
              const val = e.target.value;
              setDueDate(val);
              void onSaveMain({ dueDate: val || null });
            }}
            className="w-full text-xs rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          />
        </div>
      </div>

      {/* Nhật ký hoạt động */}
      <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08] space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5" aria-hidden="true" />
          {t.nav.tabs.activity}
        </h4>
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {activities.map((act) => (
            <div
              key={act.id}
              className="text-xs text-slate-600 dark:text-zinc-400 leading-snug"
            >
              <span className="text-slate-900 dark:text-zinc-200 font-medium">
                {act.actor.name}:
              </span>{" "}
              {act.detail}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
