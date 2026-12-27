"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, AlertTriangle, Eye, Layers, Tag, Trash2, X } from "lucide-react";
import {
  ActivityItem,
  AttachmentItem,
  CommentItem,
  IssueTypeValue,
  LinkedTaskSummary,
  PRIORITY_META,
  STORY_POINTS_OPTIONS,
  SprintItem,
  SubtaskItem,
  TaskItem,
  TaskLinkItem,
  TaskLinkTypeValue,
  TaskPriorityType,
  TaskStatusType,
  TaskWatcherItem,
  WorkspaceMemberItem,
} from "@/types/app";
import {
  buildIssueTypeSelectOptions,
  buildStatusSelectOptions,
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getCompletedStatusId,
  getIssueTypeMeta,
  getStartedStatusId,
  isCompletedStatus,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
} from "@/lib/project-schema";
import { cn, toDateInputValue } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { MarkdownText } from "@/components/ui/markdown-text";
import { MarkdownToolbar } from "@/components/ui/markdown-toolbar";
import { TaskLinksSection } from "./task-links-section";
import { TaskAttachmentsSection } from "./task-attachments-section";
import { TaskSubtasksSection } from "./task-subtasks-section";
import { TaskCommentsSection } from "./task-comments-section";
import { TaskAiToolbar } from "./task-ai-toolbar";
import { TaskWorklogSection } from "./task-worklog-section";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";

interface TaskDetailModalProps {
  task: TaskItem | null;
  allTasks: TaskItem[];
  sprints: SprintItem[];
  members: WorkspaceMemberItem[];
  statuses?: ProjectStatusConfig[];
  issueTypes?: ProjectIssueTypeConfig[];
  currentUserId: string;
  isAdmin: boolean;
  canEdit: boolean;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

// Modal xem chi tiết chuẩn Jira: tách wrapper remount theo task.id để khởi tạo state sạch
export function TaskDetailModal(props: TaskDetailModalProps) {
  if (!props.task) return null;
  return (
    <TaskDetailModalContent
      key={props.task.id}
      {...props}
      task={props.task}
    />
  );
}

interface TaskDetailModalContentProps extends Omit<TaskDetailModalProps, "task"> {
  task: TaskItem;
}

// Nội dung chi tiết công việc (điều phối metadata và 4 sub-component chuyên biệt)
function TaskDetailModalContent({
  task,
  allTasks,
  sprints,
  members,
  statuses = DEFAULT_PROJECT_STATUSES,
  issueTypes = DEFAULT_PROJECT_ISSUE_TYPES,
  currentUserId,
  isAdmin,
  canEdit,
  onClose,
  onUpdated,
}: TaskDetailModalContentProps) {
  const { showToast } = useToast();
  const { t, locale, getPriorityLabel, getStatusLabel, getIssueTypeLabel } = useI18n();
  const legacySuffix = locale === "vi" ? "Đã xóa" : "Legacy";
  const descTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [editingDesc, setEditingDesc] = useState(false);
  const [type, setType] = useState<IssueTypeValue>(task.type ?? "TASK");
  const [status, setStatus] = useState<TaskStatusType>(task.status);
  const [priority, setPriority] = useState<TaskPriorityType>(task.priority);
  const [storyPoints, setStoryPoints] = useState<string>(
    task.storyPoints ? String(task.storyPoints) : ""
  );
  const [estimatedHours, setEstimatedHours] = useState<string>(
    task.estimatedHours ? String(task.estimatedHours) : ""
  );
  const [sprintId, setSprintId] = useState<string>(task.sprintId ?? "");
  const [epicId, setEpicId] = useState<string>(task.epicId ?? "");
  const [assigneeId, setAssigneeId] = useState<string>(task.assigneeId ?? "");
  const [startDate, setStartDate] = useState<string>(toDateInputValue(task.startDate ?? null));
  const [dueDate, setDueDate] = useState<string>(toDateInputValue(task.dueDate));
  const [labels, setLabels] = useState<string[]>(task.labels ?? []);
  const [newLabel, setNewLabel] = useState("");

  const [subtasks, setSubtasks] = useState<SubtaskItem[]>(task.subtasks ?? []);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [outgoingLinks, setOutgoingLinks] = useState<TaskLinkItem[]>(
    task.outgoingLinks ?? []
  );
  const [incomingLinks, setIncomingLinks] = useState<TaskLinkItem[]>(
    task.incomingLinks ?? []
  );
  const [epicChildren, setEpicChildren] = useState<
    Array<LinkedTaskSummary & { storyPoints?: number | null }>
  >([]);
  const [watchers, setWatchers] = useState<TaskWatcherItem[]>(task.watchers ?? []);
  const [togglingWatch, setTogglingWatch] = useState(false);

  const isWatching = useMemo(
    () => watchers.some((w) => w.userId === currentUserId),
    [watchers, currentUserId]
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const epics = useMemo(
    () => allTasks.filter((t) => t.type === "EPIC" && t.id !== task.id),
    [allTasks, task.id]
  );

  const linkableTasks = useMemo(
    () => allTasks.filter((t) => t.id !== task.id),
    [allTasks, task.id]
  );

  // Danh sách các task đang chặn task hiện tại mà chưa thuộc nhóm Hoàn thành (COMPLETED)
  const activeBlockers = useMemo(() => {
    const list: LinkedTaskSummary[] = [];
    for (const l of incomingLinks) {
      if (l.type === "BLOCKS" && l.sourceTask && !isCompletedStatus(l.sourceTask.status, statuses)) {
        list.push(l.sourceTask);
      }
    }
    for (const l of outgoingLinks) {
      if (l.type === "IS_BLOCKED_BY" && l.targetTask && !isCompletedStatus(l.targetTask.status, statuses)) {
        list.push(l.targetTask);
      }
    }
    return list;
  }, [incomingLinks, outgoingLinks, statuses]);

  const loadTaskDetail = useCallback(async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`);
      const data = await res.json();
      if (data.task) {
        setSubtasks(data.task.subtasks ?? []);
        setComments(data.task.comments ?? []);
        setActivities(data.task.activities ?? []);
        setAttachments(data.task.attachments ?? []);
        setOutgoingLinks(data.task.outgoingLinks ?? []);
        setIncomingLinks(data.task.incomingLinks ?? []);
        setEpicChildren(data.task.epicChildren ?? []);
        setWatchers(data.task.watchers ?? []);
      }
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    }
  }, []);

  // Tải chi tiết mở rộng (comments, activities, attachments, links, epicChildren, watchers)
  useEffect(() => {
    let cancelled = false;
    async function fetchDetail() {
      try {
        const res = await fetch(`/api/tasks/${task.id}`);
        const data = await res.json();
        if (!cancelled && data.task) {
          setSubtasks(data.task.subtasks ?? []);
          setComments(data.task.comments ?? []);
          setActivities(data.task.activities ?? []);
          setAttachments(data.task.attachments ?? []);
          setOutgoingLinks(data.task.outgoingLinks ?? []);
          setIncomingLinks(data.task.incomingLinks ?? []);
          setEpicChildren(data.task.epicChildren ?? []);
          setWatchers(data.task.watchers ?? []);
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời
      }
    }
    void fetchDetail();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [task.id, onClose]);

  async function handleSaveMain(patch: Record<string, unknown>) {
    if (!canEdit) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Nếu bị Workflow Guard chặn chuyển trạng thái, hoàn tác lại trạng thái hiển thị
        if (data.guardBlocked) {
          setStatus(task.status);
        }
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }
      if (data.autoMovedToInProgress) {
        setStatus(getStartedStatusId(statuses));
        showToast(
          locale === "vi"
            ? "Tự động chuyển sang Đang làm khi gán người phụ trách"
            : "Automatically moved to In Progress on assignment",
          "info"
        );
      }
      if (data.blockWarning) {
        showToast(data.blockWarning, "info");
      }
      await onUpdated();
      await loadTaskDetail(task.id);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleSubtask(sub: SubtaskItem) {
    if (!canEdit) return;
    const nextCompleted = !sub.completed;
    setSubtasks((prev) =>
      prev.map((s) => (s.id === sub.id ? { ...s, completed: nextCompleted } : s))
    );
    const res = await fetch(`/api/tasks/${task.id}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subtaskId: sub.id, completed: nextCompleted }),
    });
    const data = await res.json().catch(() => ({}));
    if (data.autoCompletedTask) {
      setStatus(getCompletedStatusId(statuses));
      showToast(
        locale === "vi"
          ? "100% việc con đã xong — tự động chuyển sang Hoàn thành!"
          : "All subtasks completed — task moved to Done!",
        "success"
      );
    }
    await onUpdated();
  }

  async function handleAddSubtask(payload: {
    title: string;
    assigneeId?: string | null;
    dueDate?: string | null;
  }) {
    if (!canEdit) return false;
    const res = await fetch(`/api/tasks/${task.id}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.subtask) {
      setSubtasks((prev) => [...prev, data.subtask]);
      await onUpdated();
      return true;
    }
    return false;
  }

  async function handleUpdateSubtask(
    subtaskId: string,
    patch: { assigneeId?: string | null; dueDate?: string | null }
  ) {
    if (!canEdit) return;
    const res = await fetch(`/api/tasks/${task.id}/subtasks`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subtaskId, ...patch }),
    });
    const data = await res.json();
    if (res.ok && data.subtask) {
      setSubtasks((prev) =>
        prev.map((s) => (s.id === subtaskId ? data.subtask : s))
      );
      await onUpdated();
    } else {
      showToast(data.error ?? t.common.unknownError, "error");
    }
  }

  // Bật/tắt theo dõi công việc (Watchers)
  async function handleToggleWatch() {
    if (togglingWatch) return;
    setTogglingWatch(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/watchers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }
      setWatchers(data.watchers ?? []);
      showToast(
        data.watching
          ? locale === "vi"
            ? "Đang theo dõi công việc này"
            : "Now watching this task"
          : locale === "vi"
          ? "Đã bỏ theo dõi công việc này"
          : "Stopped watching this task",
        "info"
      );
    } finally {
      setTogglingWatch(false);
    }
  }

  async function handleDeleteSubtask(subtaskId: string) {
    if (!canEdit) return;
    setSubtasks((prev) => prev.filter((s) => s.id !== subtaskId));
    const res = await fetch(
      `/api/tasks/${task.id}/subtasks?subtaskId=${encodeURIComponent(subtaskId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    await onUpdated();
  }

  async function handleAddComment(content: string) {
    if (!canEdit) return false;
    const res = await fetch(`/api/tasks/${task.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    const data = await res.json();
    if (!res.ok || !data.comment) {
      showToast(data.error ?? t.common.unknownError, "error");
      return false;
    }
    setComments((prev) => [...prev, data.comment]);
    await onUpdated();
    return true;
  }

  async function handleEditComment(commentId: string, content: string) {
    const res = await fetch(`/api/tasks/${task.id}/comments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId, content }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? t.common.unknownError, "error");
      return false;
    }
    setComments((prev) => prev.map((c) => (c.id === commentId ? data.comment : c)));
    showToast(t.task.updatedToast, "success");
    return true;
  }

  async function handleDeleteComment(commentId: string) {
    const res = await fetch(
      `/api/tasks/${task.id}/comments?commentId=${encodeURIComponent(commentId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    showToast(t.common.delete, "success");
    await onUpdated();
  }

  async function handleAddLink(linkType: TaskLinkTypeValue, targetTaskId: string) {
    if (!canEdit) return false;
    const res = await fetch(`/api/tasks/${task.id}/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: linkType, targetTaskId }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? t.common.unknownError, "error");
      return false;
    }
    showToast(t.task.updatedToast, "success");
    await loadTaskDetail(task.id);
    await onUpdated();
    return true;
  }

  async function handleDeleteLink(linkId: string) {
    if (!canEdit) return;
    const res = await fetch(
      `/api/tasks/${task.id}/links?linkId=${encodeURIComponent(linkId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    await loadTaskDetail(task.id);
    await onUpdated();
  }

  async function handleUploadFile(file: File) {
    if (!canEdit) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/tasks/${task.id}/attachments`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }
      setAttachments((prev) => [data.attachment, ...prev]);
      showToast(
        data.storageMode === "cloudinary"
          ? "Cloudinary upload OK"
          : t.task.updatedToast,
        "success"
      );
      await onUpdated();
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(attachmentId: string) {
    if (!canEdit) return;
    const res = await fetch(
      `/api/tasks/${task.id}/attachments?attachmentId=${encodeURIComponent(attachmentId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    showToast(t.task.attachments.remove, "info");
    await onUpdated();
  }

  async function handleAddLabel(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newLabel.trim();
    if (!cleaned || labels.includes(cleaned) || !canEdit) return;
    const next = [...labels, cleaned];
    setLabels(next);
    setNewLabel("");
    await handleSaveMain({ labels: next });
  }

  async function handleRemoveLabel(labelToRemove: string) {
    if (!canEdit) return;
    const next = labels.filter((lb) => lb !== labelToRemove);
    setLabels(next);
    await handleSaveMain({ labels: next });
  }

  async function handleDelete() {
    if (!canEdit) return;
    const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    showToast(t.task.deletedToast, "success");
    await onUpdated();
    onClose();
  }

  const typeMeta = getIssueTypeMeta(type, issueTypes);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${t.task.editTitle} ${task.code}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08] sticky top-0 bg-white/95 dark:bg-[#111114]/95 glass-surface backdrop-blur-md z-10">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "text-[10px] font-semibold px-2 py-0.5 rounded border",
                typeMeta.badgeClass
              )}
            >
              {typeMeta.shortLabel}
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/25 text-indigo-700 dark:text-indigo-300 tabular-nums">
              {task.code}
            </span>
            {saving && (
              <span aria-live="polite" className="text-xs text-zinc-500">
                {t.common.saving}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={togglingWatch}
              onClick={() => void handleToggleWatch()}
              title={
                watchers.length > 0
                  ? `${locale === "vi" ? "Đang theo dõi" : "Watchers"}: ${watchers
                      .map((w) => w.user.name)
                      .join(", ")}`
                  : locale === "vi"
                  ? "Theo dõi công việc này để nhận thông báo"
                  : "Watch this task for notifications"
              }
              className={cn(
                "px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer transition",
                isWatching
                  ? "border-indigo-400/70 dark:border-indigo-500/50 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                  : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              )}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isWatching
                  ? locale === "vi"
                    ? "Đang theo dõi"
                    : "Watching"
                  : locale === "vi"
                  ? "Theo dõi"
                  : "Watch"}
              </span>
              {watchers.length > 0 && (
                <span className="font-mono text-[10.5px] px-1 rounded bg-black/5 dark:bg-white/10 tabular-nums">
                  {watchers.length}
                </span>
              )}
            </button>
            {canEdit &&
              (confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium tactile-press cursor-pointer"
                  >
                    {t.common.confirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={t.task.deleteTask}
                  onClick={() => setConfirmDelete(true)}
                  title={t.task.deleteTask}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 tactile-press cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              ))}
            <button
              type="button"
              aria-label={t.common.close}
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Banner cảnh báo khi công việc đang bị block */}
        {activeBlockers.length > 0 && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              <strong>{t.board.blockedBadge}:</strong>{" "}
              {activeBlockers.map((b) => `${b.code} (${b.title})`).join(", ")}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
          {/* Cột trái: Tiêu đề, Mô tả, Epic Children, Labels, Links, Attachments, Subtasks, Comments */}
          <div className="md:col-span-2 space-y-6">
            <div>
              <input
                disabled={!canEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  if (title.trim() && title !== task.title) {
                    handleSaveMain({ title });
                  }
                }}
                className="w-full text-lg font-semibold bg-transparent border-b border-transparent focus:border-indigo-500 focus:outline-none pb-1 text-slate-900 dark:text-zinc-50"
              />
              <div className="mt-3">
                <TaskAiToolbar
                  taskId={task.id}
                  title={title}
                  description={description}
                  type={type}
                  commentCount={comments.length}
                  canEdit={canEdit}
                  onApplyDescription={(markdown) => {
                    setDescription(markdown);
                    setEditingDesc(false);
                    void handleSaveMain({ description: markdown });
                  }}
                  onAddSubtasks={async (newTitles) => {
                    const created: SubtaskItem[] = [];
                    for (const stTitle of newTitles) {
                      const res = await fetch(`/api/tasks/${task.id}/subtasks`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ title: stTitle }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        if (d.subtask) created.push(d.subtask);
                      }
                    }
                    if (created.length > 0) {
                      setSubtasks((prev) => [...prev, ...created]);
                      await onUpdated();
                    }
                  }}
                  onApplyEstimate={({ storyPoints: sp, priority: prio, labels: newLabels }) => {
                    const mergedLabels = Array.from(new Set([...labels, ...newLabels]));
                    setStoryPoints(String(sp));
                    setPriority(prio);
                    setLabels(mergedLabels);
                    void handleSaveMain({
                      storyPoints: sp,
                      priority: prio,
                      labels: mergedLabels,
                    });
                  }}
                />
              </div>
              {editingDesc || !description.trim() ? (
                <div className="mt-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#18181b] overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/40 focus-within:border-indigo-500 transition">
                  {canEdit && (
                    <MarkdownToolbar
                      textareaRef={descTextareaRef}
                      value={description}
                      onChange={setDescription}
                    />
                  )}
                  <textarea
                    ref={descTextareaRef}
                    disabled={!canEdit}
                    rows={4}
                    autoFocus={editingDesc}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    onBlur={(e) => {
                      // Không đóng chế độ sửa khi người dùng bấm nút trên thanh công cụ Markdown
                      if (e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)) {
                        return;
                      }
                      setEditingDesc(false);
                      if (description !== (task.description ?? "")) {
                        handleSaveMain({ description });
                      }
                    }}
                    placeholder={t.task.descPlaceholder}
                    className="w-full text-sm text-slate-700 dark:text-zinc-300 bg-transparent p-3 focus:outline-none resize-y"
                  />
                </div>
              ) : (
                <div
                  onClick={() => canEdit && setEditingDesc(true)}
                  className="group relative mt-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#18181b]/70 p-3 text-sm text-slate-700 dark:text-zinc-300 hover:border-indigo-400/50 transition-colors cursor-text"
                >
                  <MarkdownText content={description} />
                  {canEdit && (
                    <span className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-[10px] text-slate-600 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-white/10 px-1.5 py-0.5 rounded transition-opacity">
                      {t.common.edit}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Danh sách công việc con thuộc Epic (nếu đây là EPIC) */}
            {type === "EPIC" && (
              <div className="space-y-2 rounded-xl border border-violet-500/25 bg-violet-500/5 p-3.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  Epic ({epicChildren.filter((c) => c.status === "DONE").length}/
                  {epicChildren.length} {t.common.done})
                </h4>
                {epicChildren.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-zinc-500">
                    {t.common.noData}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {epicChildren.map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/[0.08]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-violet-600 dark:text-violet-400">
                            {ch.code}
                          </span>
                          <span className="truncate text-slate-800 dark:text-zinc-200">
                            {ch.title}
                          </span>
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-zinc-300 shrink-0">
                          {getStatusLabel(ch.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Nhãn (Labels) */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                {t.task.labelsLabel} ({labels.length})
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                {labels.map((lb) => (
                  <span
                    key={lb}
                    className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-zinc-300"
                  >
                    {lb}
                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`${t.common.delete} ${lb}`}
                        onClick={() => handleRemoveLabel(lb)}
                        className="text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </span>
                ))}
                {canEdit && (
                  <form onSubmit={handleAddLabel} className="inline-flex items-center gap-1">
                    <input
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder={`+ ${t.common.add}…`}
                      className="w-28 text-xs px-2 py-1 rounded-md bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    />
                  </form>
                )}
              </div>
            </div>

            <TaskLinksSection
              outgoingLinks={outgoingLinks}
              incomingLinks={incomingLinks}
              linkableTasks={linkableTasks}
              canEdit={canEdit}
              onAddLink={handleAddLink}
              onDeleteLink={handleDeleteLink}
            />

            <TaskAttachmentsSection
              attachments={attachments}
              currentUserId={currentUserId}
              isAdmin={isAdmin}
              canEdit={canEdit}
              uploading={uploading}
              onUploadFile={handleUploadFile}
              onDeleteAttachment={handleDeleteAttachment}
            />

            <TaskSubtasksSection
              subtasks={subtasks}
              members={members}
              canEdit={canEdit}
              onToggleSubtask={handleToggleSubtask}
              onAddSubtask={handleAddSubtask}
              onUpdateSubtask={handleUpdateSubtask}
              onDeleteSubtask={handleDeleteSubtask}
            />

            <TaskWorklogSection
              taskId={task.id}
              taskCode={task.code}
              taskTitle={title}
              estimatedHours={estimatedHours ? Number(estimatedHours) : null}
              currentUserId={currentUserId}
              isAdmin={isAdmin}
              canEdit={canEdit}
              onChanged={async () => {
                await onUpdated();
                await loadTaskDetail(task.id);
              }}
            />

            <TaskCommentsSection
              comments={comments}
              members={members}
              currentUserId={currentUserId}
              isAdmin={isAdmin}
              canEdit={canEdit}
              onAddComment={handleAddComment}
              onEditComment={handleEditComment}
              onDeleteComment={handleDeleteComment}
            />
          </div>

          {/* Cột phải: Thuộc tính chuẩn Jira & Activity Log */}
          <div className="space-y-4 md:border-l md:border-slate-200/80 dark:md:border-white/[0.08] md:pl-5">
            <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  {t.task.typeLabel}
                </label>
                <CustomSelect
                  ariaLabel={t.task.typeLabel}
                  disabled={!canEdit}
                  value={type}
                  onChange={(v) => {
                    const val = v as IssueTypeValue;
                    setType(val);
                    handleSaveMain({ type: val });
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
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  {t.task.statusLabel}
                </label>
                <CustomSelect
                  ariaLabel={t.task.statusLabel}
                  disabled={!canEdit}
                  value={status}
                  onChange={(v) => {
                    const val = v as TaskStatusType;
                    setStatus(val);
                    handleSaveMain({ status: val });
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
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  {t.task.priorityLabel}
                </label>
                <CustomSelect
                  ariaLabel={t.task.priorityLabel}
                  disabled={!canEdit}
                  value={priority}
                  onChange={(v) => {
                    const val = v as TaskPriorityType;
                    setPriority(val);
                    handleSaveMain({ priority: val });
                  }}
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

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  {t.task.storyPointsLabel}
                </label>
                <CustomSelect
                  ariaLabel={t.task.storyPointsLabel}
                  disabled={!canEdit}
                  value={storyPoints}
                  onChange={(val) => {
                    setStoryPoints(val);
                    handleSaveMain({ storyPoints: val ? Number(val) : null });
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
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                      {t.task.sprintLabel}
                    </label>
                    <CustomSelect
                      ariaLabel={t.task.sprintLabel}
                      disabled={!canEdit}
                      value={sprintId}
                      onChange={(val) => {
                        setSprintId(val);
                        handleSaveMain({ sprintId: val || null });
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
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                      {t.task.epicLabel}
                    </label>
                    <CustomSelect
                      ariaLabel={t.task.epicLabel}
                      disabled={!canEdit}
                      value={epicId}
                      onChange={(val) => {
                        setEpicId(val);
                        handleSaveMain({ epicId: val || null });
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
                  className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1"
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
                    handleSaveMain({ assigneeId: val || null });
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
                  className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1"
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
                      void handleSaveMain({ estimatedHours: num });
                    }
                  }}
                  className="w-full text-xs rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-start-date"
                  className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1"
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
                    handleSaveMain({ startDate: val || null });
                  }}
                  className="w-full text-xs rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-due-date"
                  className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1"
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
                    handleSaveMain({ dueDate: val || null });
                  }}
                  className="w-full text-xs rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-200 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
              </div>
            </div>

            {/* Nhật ký hoạt động */}
            <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08] space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                {t.nav.tabs.activity}
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {activities.map((act) => (
                  <div
                    key={act.id}
                    className="text-[11px] text-slate-600 dark:text-zinc-400 leading-snug"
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
        </div>
      </div>
    </div>
  );
}
