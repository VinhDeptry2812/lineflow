"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { ISSUE_TEMPLATES, isDefaultTemplateOrEmpty } from "@/lib/issue-templates";
import {
  ISSUE_TYPE_META,
  IssueTypeValue,
  PRIORITY_META,
  STATUS_COLUMNS,
  STORY_POINTS_OPTIONS,
  SprintItem,
  TaskItem,
  TaskPriorityType,
  TaskStatusType,
  WorkspaceMemberItem,
} from "@/types/app";

interface CreateTaskModalProps {
  open: boolean;
  defaultStatus: TaskStatusType;
  defaultSprintId?: string | null;
  defaultDueDate?: string;
  projectId: string;
  members: WorkspaceMemberItem[];
  sprints: SprintItem[];
  epics: TaskItem[];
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
  onClose,
  onCreated,
}: CreateTaskModalProps) {
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<IssueTypeValue>("TASK");
  const [status, setStatus] = useState<TaskStatusType>(defaultStatus);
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
        showToast("Đã tạo công việc mới", "success");
        await onCreated();
        onClose();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Không thể tạo công việc", "error");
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
            Tạo công việc mới
          </h3>
          <button
            type="button"
            aria-label="Đóng hộp thoại tạo công việc"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">Loại Issue</label>
              <CustomSelect
                ariaLabel="Loại Issue"
                value={type}
                onChange={(v) => {
                  const nextType = v as IssueTypeValue;
                  setType(nextType);
                  // Tự động điền mẫu chuẩn nếu ô mô tả đang trống hoặc đang chứa mẫu cũ
                  if (isDefaultTemplateOrEmpty(description) && nextType !== "TASK") {
                    setDescription(ISSUE_TEMPLATES[nextType]);
                  }
                }}
                searchable={false}
                className="w-full"
                options={(Object.keys(ISSUE_TYPE_META) as IssueTypeValue[]).map((k) => ({
                  value: k,
                  label: ISSUE_TYPE_META[k].label,
                  badge: ISSUE_TYPE_META[k].shortLabel,
                }))}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">Story Points</label>
              <CustomSelect
                ariaLabel="Story Points"
                value={storyPoints}
                onChange={setStoryPoints}
                searchable={false}
                className="w-full"
                options={[
                  { value: "", label: "Chưa ước lượng" },
                  ...STORY_POINTS_OPTIONS.map((pt) => ({
                    value: String(pt),
                    label: `${pt} điểm`,
                    badge: `${pt} SP`,
                  })),
                ]}
              />
            </div>
          </div>

          <div>
            <label htmlFor="create-task-input-title" className="block text-xs text-zinc-400 mb-1">
              Tiêu đề
            </label>
            <input
              id="create-task-input-title"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Thiết kế API lọc task theo độ ưu tiên…"
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="create-task-desc" className="block text-xs text-slate-500 dark:text-zinc-400">
                Mô tả
              </label>
              <button
                type="button"
                onClick={() => setDescription(ISSUE_TEMPLATES[type])}
                className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Chèn mẫu {ISSUE_TYPE_META[type].label}
              </button>
            </div>
            <textarea
              id="create-task-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Chi tiết yêu cầu hoặc tiêu chí hoàn thành…"
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">Trạng thái</label>
              <CustomSelect
                ariaLabel="Trạng thái"
                value={status}
                onChange={(v) => setStatus(v as TaskStatusType)}
                searchable={false}
                className="w-full"
                options={STATUS_COLUMNS.map((c) => ({
                  value: c.id,
                  label: c.label,
                  dotClass: c.dotColor,
                }))}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">Độ ưu tiên</label>
              <CustomSelect
                ariaLabel="Độ ưu tiên"
                value={priority}
                onChange={(v) => setPriority(v as TaskPriorityType)}
                searchable={false}
                className="w-full"
                options={(Object.keys(PRIORITY_META) as TaskPriorityType[]).map((key) => ({
                  value: key,
                  label: PRIORITY_META[key].label,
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
                <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">Sprint</label>
                <CustomSelect
                  ariaLabel="Chọn Sprint"
                  value={sprintId}
                  onChange={setSprintId}
                  searchable={sprints.length > 4}
                  searchPlaceholder="Tìm Sprint…"
                  className="w-full"
                  options={[
                    { value: "", label: "Backlog" },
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
                <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">Thuộc Epic</label>
                <CustomSelect
                  ariaLabel="Chọn Epic"
                  value={epicId}
                  onChange={setEpicId}
                  searchable={epics.length > 4}
                  searchPlaceholder="Tìm Epic…"
                  className="w-full"
                  options={[
                    { value: "", label: "Không thuộc Epic" },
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
              <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">Người phụ trách</label>
              <CustomSelect
                ariaLabel="Người phụ trách"
                value={assigneeId}
                onChange={setAssigneeId}
                searchable={members.length > 4}
                searchPlaceholder="Tìm thành viên…"
                className="w-full"
                options={[
                  { value: "", label: "Chưa giao" },
                  ...members.map((m) => ({
                    value: m.user.id,
                    label: m.user.name,
                    avatarFallback: m.user.name.slice(0, 1).toUpperCase(),
                  })),
                ]}
              />
            </div>
            <div>
              <label htmlFor="create-task-labels" className="block text-xs text-zinc-400 mb-1">
                Nhãn (cách nhau dấu phẩy)
              </label>
              <input
                id="create-task-labels"
                value={labelsInput}
                onChange={(e) => setLabelsInput(e.target.value)}
                placeholder="Frontend, UI/UX…"
                className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="create-task-start-date" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                Ngày bắt đầu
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
                Hạn chót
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
                Ước lượng (giờ)
              </label>
              <input
                id="create-task-est-hours"
                type="number"
                step="0.5"
                min="0"
                max="1000"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                placeholder="Vd: 6"
                className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 tactile-press cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/25 disabled:opacity-50 text-xs font-semibold tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
            >
              {saving ? "Đang tạo…" : "Tạo công việc"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
