"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Eye,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  ActivityItem,
  AttachmentItem,
  CommentItem,
  IssueTypeValue,
  LinkedTaskSummary,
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
import { TaskDetailSidebar } from "./task-detail-sidebar";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  animateModalEnter,
  animateModalExit,
  MOTION,
  shouldReduceMotion,
} from "@/lib/motion";

gsap.registerPlugin(useGSAP, Flip);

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
  isFullView?: boolean;
  onToggleFullView?: () => void;
  sidebarCollapsed?: boolean;
  projectName?: string;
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

// Nội dung chi tiết công việc: hỗ trợ chuyển đổi mượt bằng GSAP Flip giữa Center Modal & Full View 2 cột cuộn độc lập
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
  isFullView = false,
  onToggleFullView,
  sidebarCollapsed = false,
  projectName,
  onClose,
  onUpdated,
}: TaskDetailModalContentProps) {
  const { showToast } = useToast();
  const { t, locale, getStatusLabel } = useI18n();
  const legacySuffix = locale === "vi" ? "Đã xóa" : "Legacy";
  const descTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const closingRef = useRef(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Đóng mượt 2 chiều bằng GSAP trước khi gọi onClose
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    animateModalExit(
      isFullView ? null : backdropRef.current,
      panelRef.current,
      onClose
    );
  }, [isFullView, onClose]);

  // Chuyển đổi giữa Center Modal và Full View có chụp trạng thái GSAP Flip
  const handleToggleFullView = useCallback(() => {
    if (!onToggleFullView) return;
    if (panelRef.current && !shouldReduceMotion()) {
      flipStateRef.current = Flip.getState(panelRef.current);
    }
    onToggleFullView();
  }, [onToggleFullView]);

  // Chạy hoạt ảnh mở lần đầu khi mount
  useGSAP(
    () => {
      animateModalEnter(
        isFullView ? null : backdropRef.current,
        panelRef.current
      );
    },
    { scope: backdropRef }
  );

  // Chạy GSAP Flip morph mượt 60fps mỗi khi chuyển giữa Center Modal và Full View
  useLayoutEffect(() => {
    const state = flipStateRef.current;
    const panel = panelRef.current;
    if (!state || !panel) return;
    flipStateRef.current = null;
    if (shouldReduceMotion()) return;

    Flip.from(state, {
      duration: MOTION.slow,
      ease: MOTION.easeOut,
      simple: true,
      clearProps: "transform",
    });
  }, [isFullView]);

  // Sao chép liên kết trực tiếp (?project=...&task=CODE) vào clipboard
  async function handleCopyTaskLink() {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.origin);
    if (task.projectId) {
      url.searchParams.set("project", task.projectId);
    }
    url.searchParams.set("task", task.code);
    const shareUrl = url.toString();

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      showToast(
        locale === "vi"
          ? `Đã sao chép liên kết ${task.code}`
          : `Copied link for ${task.code}`,
        "success"
      );
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast(
        locale === "vi"
          ? "Không thể sao chép tự động, vui lòng copy từ thanh địa chỉ."
          : "Could not copy automatically. Please copy from address bar.",
        "info"
      );
    }
  }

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
      if (e.key === "Escape") {
        requestClose();
        return;
      }
      // Phím tắt Shift+F chuyển nhanh giữa Center Modal và Full View khi không đang nhập liệu
      if (
        e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.toLowerCase() === "f"
      ) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        handleToggleFullView();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [task.id, requestClose, handleToggleFullView]);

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
    requestClose();
  }

  const typeMeta = getIssueTypeMeta(type, issueTypes);

  return (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal={!isFullView}
      aria-label={`${t.task.editTitle} ${task.code}`}
      data-task-view-mode={isFullView ? "full" : "modal"}
      onClick={() => {
        if (!isFullView) requestClose();
      }}
      className={cn(
        "fixed overscroll-contain",
        isFullView
          ? cn(
              "inset-y-0 right-0 left-0 z-[35] flex flex-col",
              sidebarCollapsed ? "lg:left-0" : "lg:left-60"
            )
          : "inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-3 sm:p-5"
      )}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "flex flex-col overflow-hidden bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 will-change-transform",
          isFullView
            ? "w-full h-full rounded-none border-l border-slate-200/80 dark:border-white/[0.08]"
            : "w-full max-w-4xl h-[min(90vh,860px)] rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl"
        )}
      >
        {/* Header cố định đồng bộ chiều cao 52px với Topbar & Sidebar */}
        <div className="h-[52px] flex items-center justify-between gap-3 px-4 sm:px-6 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#111114]/95 glass-surface backdrop-blur-md shrink-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            {isFullView && projectName && (
              <>
                <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-zinc-400 truncate max-w-[160px]">
                  {projectName}
                </span>
                <ChevronRight
                  className="hidden sm:block w-3.5 h-3.5 text-slate-400 dark:text-zinc-600 shrink-0"
                  aria-hidden="true"
                />
              </>
            )}
            <span
              className={cn(
                "text-micro font-semibold px-2 py-0.5 rounded border shrink-0",
                typeMeta.badgeClass
              )}
            >
              {typeMeta.shortLabel}
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/25 text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
              {task.code}
            </span>
            {saving && (
              <span aria-live="polite" className="text-xs text-zinc-500 shrink-0">
                {t.common.saving}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Nút Sao chép liên kết chia sẻ nhanh (?task=LF-12) */}
            <button
              type="button"
              onClick={() => void handleCopyTaskLink()}
              aria-label={
                locale === "vi" ? "Sao chép liên kết công việc" : "Copy task link"
              }
              title={
                locale === "vi"
                  ? `Sao chép liên kết (${task.code})`
                  : `Copy link (${task.code})`
              }
              className={cn(
                "px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer transition",
                copiedLink
                  ? "border-emerald-400/70 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              )}
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {copiedLink
                  ? locale === "vi"
                    ? "Đã chép"
                    : "Copied"
                  : locale === "vi"
                  ? "Copy Link"
                  : "Copy Link"}
              </span>
            </button>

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
              <span className="hidden sm:inline">
                {isWatching
                  ? locale === "vi"
                    ? "Đang theo dõi"
                    : "Watching"
                  : locale === "vi"
                  ? "Theo dõi"
                  : "Watch"}
              </span>
              {watchers.length > 0 && (
                <span className="font-mono text-micro px-1 rounded bg-black/5 dark:bg-white/10 tabular-nums">
                  {watchers.length}
                </span>
              )}
            </button>

            {/* Nút bung toàn màn hình (Full View) / thu gọn về Modal (Shift+F) */}
            {onToggleFullView && (
              <button
                type="button"
                onClick={handleToggleFullView}
                aria-label={
                  isFullView
                    ? locale === "vi"
                      ? "Thu gọn về cửa sổ Modal"
                      : "Collapse to modal view"
                    : locale === "vi"
                    ? "Mở toàn màn hình (Full View)"
                    : "Expand to full view"
                }
                title={
                  isFullView
                    ? locale === "vi"
                      ? "Thu gọn về Modal (Shift+F)"
                      : "Collapse to Modal (Shift+F)"
                    : locale === "vi"
                    ? "Mở toàn màn hình (Shift+F)"
                    : "Expand to Full View (Shift+F)"
                }
                className={cn(
                  "p-1.5 rounded-lg border text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 tactile-press cursor-pointer transition",
                  isFullView
                    ? "border-indigo-400/60 bg-indigo-50/70 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                    : "border-slate-200 dark:border-white/10"
                )}
              >
                {isFullView ? (
                  <Minimize2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            )}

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
              title={`${t.common.close} (Esc)`}
              onClick={requestClose}
              className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Thân chia 2 cột có thanh cuộn độc lập: Cột nội dung rộng rãi bên trái + Cột thuộc tính cố định bên phải */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Cột trái: Thanh cuộn độc lập cho tiêu đề, spec dài, subtasks, worklog và bình luận */}
          <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
            <div
              className={cn(
                "space-y-6",
                isFullView
                  ? "max-w-3xl mx-auto px-5 sm:px-8 lg:px-10 py-6"
                  : "p-5 sm:p-6"
              )}
            >
              {/* Banner cảnh báo khi công việc đang bị block */}
              {activeBlockers.length > 0 && (
                <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>
                    <strong>{t.board.blockedBadge}:</strong>{" "}
                    {activeBlockers
                      .map((b) => `${b.code} (${b.title})`)
                      .join(", ")}
                  </span>
                </div>
              )}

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
                    <span className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-micro text-slate-600 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-white/10 px-1.5 py-0.5 rounded transition-opacity">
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
                        <span className="text-micro px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-zinc-300 shrink-0">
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
          </div>

          {/* Cột phải cố định có thanh cuộn độc lập: Thuộc tính chuẩn Jira & Activity Log */}
          <div className="w-full md:w-[300px] lg:w-[340px] shrink-0 overflow-y-auto overscroll-contain border-t md:border-t-0 md:border-l border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.015] p-5">
            <TaskDetailSidebar
              task={task}
              canEdit={canEdit}
              type={type}
              setType={setType}
              status={status}
              setStatus={setStatus}
              priority={priority}
              setPriority={setPriority}
              storyPoints={storyPoints}
              setStoryPoints={setStoryPoints}
              sprintId={sprintId}
              setSprintId={setSprintId}
              epicId={epicId}
              setEpicId={setEpicId}
              assigneeId={assigneeId}
              setAssigneeId={setAssigneeId}
              estimatedHours={estimatedHours}
              setEstimatedHours={setEstimatedHours}
              startDate={startDate}
              setStartDate={setStartDate}
              dueDate={dueDate}
              setDueDate={setDueDate}
              statuses={statuses}
              issueTypes={issueTypes}
              sprints={sprints}
              epics={epics}
              members={members}
              activities={activities}
              legacySuffix={legacySuffix}
              onSaveMain={handleSaveMain}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
