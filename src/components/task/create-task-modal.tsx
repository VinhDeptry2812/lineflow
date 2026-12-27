"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { ISSUE_TEMPLATES, isDefaultTemplateOrEmpty } from "@/lib/issue-templates";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  IssueTypeValue,
  PRIORITY_META,
  STORY_POINTS_OPTIONS,
  SprintItem,
  TaskItem,
  TaskPriorityType,
  TaskStatusType,
  WorkspaceMemberItem,
} from "@/types/app";
import {
  buildIssueTypeSelectOptions,
  buildStatusSelectOptions,
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getIssueTypeMeta,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
} from "@/lib/project-schema";

interface CreateTaskModalProps {
  open: boolean;
  defaultStatus: TaskStatusType;
  defaultSprintId?: string | null;
  defaultDueDate?: string;
  projectId: string;
  members: WorkspaceMemberItem[];
  sprints: SprintItem[];
  epics: TaskItem[];
  statuses?: ProjectStatusConfig[];
  issueTypes?: ProjectIssueTypeConfig[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}

// Modal tạo mới 1 công việc thủ công (hỗ trợ IssueType, Sprint, Epic, Story Points)
export function CreateTaskModal(props: CreateTaskModalProps) {
  if (!props.open) return null;
  return (
    <CreateTaskModalContent
      key={`${props.projectId}-${props.defaultStatus}-${props.defaultSprintId ?? "backlog"}-${props.defaultDueDate ?? ""}`}
      {...props}
    />
  );
}

// Nội dung form tạo công việc (tự khởi tạo sạch mỗi khi mở modal)
function CreateTaskModalContent({
  defaultStatus,
  defaultSprintId = null,
  defaultDueDate = "",
  projectId,
  members,
  sprints,
  epics,
  statuses = DEFAULT_PROJECT_STATUSES,
  issueTypes = DEFAULT_PROJECT_ISSUE_TYPES,
  onClose,
  onCreated,
}: CreateTaskModalProps) {
  const { showToast } = useToast();
  const { t, locale, getPriorityLabel, getStatusLabel, getIssueTypeLabel } = useI18n();
  const legacySuffix = locale === "vi" ? "Đã xóa" : "Legacy";
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<IssueTypeValue>("TASK");
  const [status, setStatus] = useState<TaskStatusType>(defaultStatus);

  // Lấy Markdown template ưu tiên theo Custom Issue Type của dự án, fallback về mẫu mặc định
  function resolveTemplateForType(typeId: string): string {
    const custom = issueTypes.find((it) => it.id === typeId);
    if (custom?.template?.trim()) return custom.template;
    return ISSUE_TEMPLATES[typeId] ?? "";
  }

  // Kiểm tra mô tả hiện tại có rỗng hoặc đang chứa mẫu cũ (mặc định hoặc custom) hay không
  function isTemplateOrEmptyText(text: string): boolean {
    if (isDefaultTemplateOrEmpty(text)) return true;
    const trimmed = text.trim();
    return issueTypes.some((it) => it.template && it.template.trim() === trimmed);
  }
  const [priority, setPriority] = useState<TaskPriorityType>("MEDIUM");
  const [storyPoints, setStoryPoints] = useState<string>("");
  const [estimatedHours, setEstimatedHours] = useState<string>("");
  const [sprintId, setSprintId] = useState<string>(defaultSprintId ?? "");
  const [epicId, setEpicId] = useState<string>("");
  const [assigneeId, setAssigneeId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [labelsInput, setLabelsInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Đóng hộp thoại khi nhấn phím Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const labels = labelsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          task: {
            title: title.trim(),
            description: description.trim(),
            type,
            status,
            priority,
            storyPoints: storyPoints ? Number(storyPoints) : null,
            estimatedHours: estimatedHours ? Number(estimatedHours) : null,
            sprintId: type === "EPIC" ? null : sprintId || null,
            epicId: type === "EPIC" ? null : epicId || null,
            assigneeId: assigneeId || null,
            startDate: startDate || null,
            dueDate: dueDate || null,
            labels,
          },
        }),
      });

      if (res.ok) {
        setTitle("");
        setDescription("");
        setDueDate("");
        setLabelsInput("");
        setStoryPoints("");
        setEpicId("");
        showToast(t.task.createdToast, "success");
        await onCreated();
        onClose();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? t.common.unknownError, "error");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <h3 id="create-task-title" className="text-sm font-semibold tracking-[-0.01em]">
            {t.task.createTitle}
          </h3>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.typeLabel}
              </label>
              <CustomSelect
                ariaLabel={t.task.typeLabel}
                value={type}
                onChange={(v) => {
                  const nextType = v as IssueTypeValue;
                  setType(nextType);
                  // Tự động điền mẫu chuẩn (ưu tiên custom template của dự án) nếu ô mô tả đang trống hoặc chứa mẫu cũ
                  const nextTpl = resolveTemplateForType(nextType);
                  if (isTemplateOrEmptyText(description) && nextTpl && (nextType !== "TASK" || Boolean(issueTypes.find((it) => it.id === nextType)?.template))) {
                    setDescription(nextTpl);
                  }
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
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.storyPointsLabel}
              </label>
              <CustomSelect
                ariaLabel={t.task.storyPointsLabel}
                value={storyPoints}
                onChange={setStoryPoints}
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
          </div>

          <div>
            <label htmlFor="create-task-input-title" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
              {t.task.titleLabel}
            </label>
            <input
              id="create-task-input-title"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.task.titlePlaceholder}
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="create-task-desc" className="block text-xs text-slate-500 dark:text-zinc-400">
                {t.task.descLabel}
              </label>
              <button
                type="button"
                onClick={() => setDescription(resolveTemplateForType(type))}
                className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {t.task.templateLabel}: {getIssueTypeLabel(type, getIssueTypeMeta(type, issueTypes).label)}
              </button>
            </div>
            <textarea
              id="create-task-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.task.descPlaceholder}
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.statusLabel}
              </label>
              <CustomSelect
                ariaLabel={t.task.statusLabel}
                value={status}
                onChange={(v) => setStatus(v as TaskStatusType)}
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
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.priorityLabel}
              </label>
              <CustomSelect
                ariaLabel={t.task.priorityLabel}
                value={priority}
                onChange={(v) => setPriority(v as TaskPriorityType)}
                searchable={false}
                className="w-full"
                options={(Object.keys(PRIORITY_META) as TaskPriorityType[]).map((key) => ({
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
                }))}
              />
            </div>
          </div>

          {type !== "EPIC" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                  {t.task.sprintLabel}
                </label>
                <CustomSelect
                  ariaLabel={t.task.sprintLabel}
                  value={sprintId}
                  onChange={setSprintId}
                  searchable={sprints.length > 4}
                  searchPlaceholder={t.common.search}
                  className="w-full"
                  options={[
                    { value: "", label: t.common.backlog },
                    ...sprints
                      .filter((s) => s.status !== "COMPLETED")
                      .map((s) => ({
                        value: s.id,
                        label: s.name,
                        badge: s.status,
                      })),
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                  {t.task.epicLabel}
                </label>
                <CustomSelect
                  ariaLabel={t.task.epicLabel}
                  value={epicId}
                  onChange={setEpicId}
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
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.assigneeLabel}
              </label>
              <CustomSelect
                ariaLabel={t.task.assigneeLabel}
                value={assigneeId}
                onChange={setAssigneeId}
                searchable={members.length > 4}
                searchPlaceholder={t.common.search}
                className="w-full"
                options={[
                  { value: "", label: t.common.unassigned },
                  ...members.map((m) => ({
                    value: m.user.id,
                    label: m.user.name,
                    avatarFallback: m.user.name.slice(0, 1).toUpperCase(),
                  })),
                ]}
              />
            </div>
            <div>
              <label htmlFor="create-task-labels" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.labelsLabel}
              </label>
              <input
                id="create-task-labels"
                value={labelsInput}
                onChange={(e) => setLabelsInput(e.target.value)}
                placeholder={t.task.labelsPlaceholder}
                className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="create-task-start-date" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.startDateLabel}
              </label>
              <input
                id="create-task-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
            </div>
            <div>
              <label htmlFor="create-task-due-date" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.dueDateLabel}
              </label>
              <input
                id="create-task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
            </div>
            <div>
              <label htmlFor="create-task-est-hours" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                {t.task.estimatedHoursLabel}
              </label>
              <input
                id="create-task-est-hours"
                type="number"
                step="0.5"
                min="0"
                max="1000"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                placeholder={locale === "vi" ? "Vd: 6" : "e.g. 6"}
                className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 tactile-press cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/25 disabled:opacity-50 text-xs font-semibold tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
            >
              {saving ? t.common.creating : t.nav.createTask}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
