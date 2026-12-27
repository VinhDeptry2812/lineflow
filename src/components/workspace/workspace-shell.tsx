"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Bot, Menu, PanelLeftOpen, Plus, Settings, Sparkles, Square, Trash2 } from "lucide-react";
import {
  IssueTypeValue,
  SavedViewItem,
  SprintItem,
  TaskItem,
  TaskPriorityType,
  TaskStatusType,
  WorkspaceItem,
} from "@/types/app";
import { KanbanBoard } from "@/components/board/kanban-board";
import { ListView } from "@/components/board/list-view";
import { NotificationBell } from "@/components/workspace/notification-bell";
import { WorkspaceSidebar } from "@/components/workspace/workspace-sidebar";
import {
  ActiveTab,
  WorkspaceFilterBar,
} from "@/components/workspace/workspace-filter-bar";
import { useToast } from "@/components/ui/toast";
import { isTaskOverdue } from "@/lib/utils";
import { toggleAppTheme } from "@/lib/theme";
import { extractDateKey, formatDateKey } from "@/lib/calendar";
import { parseWorkflowConfig } from "@/lib/workflow";
import { hasPermission } from "@/lib/permissions";
import {
  isCompletedStatus,
  parseProjectIssueTypes,
  parseProjectStatuses,
} from "@/lib/project-schema";
import {
  ActiveWorklogTimer,
  clearActiveTimer,
  formatTimerSeconds,
  getActiveTimer,
  subscribeActiveTimer,
} from "@/lib/worklog-timer";
import { useI18n } from "@/components/providers/i18n-provider";
import { LanguageSwitcher } from "@/components/ui/language-switcher";

gsap.registerPlugin(useGSAP);

// Tải lười (code splitting) cho các góc nhìn nặng (Recharts, Backlog) và toàn bộ Modal
const BacklogSprintsView = dynamic(
  () =>
    import("@/components/board/backlog-sprints-view").then(
      (m) => m.BacklogSprintsView
    ),
  { ssr: false }
);
const CalendarView = dynamic(
  () =>
    import("@/components/board/calendar-view").then((m) => m.CalendarView),
  { ssr: false }
);
const TimelineView = dynamic(
  () =>
    import("@/components/board/timeline-view").then((m) => m.TimelineView),
  { ssr: false }
);
const TrashModal = dynamic(
  () =>
    import("@/components/workspace/trash-modal").then((m) => m.TrashModal),
  { ssr: false }
);
const AnalyticsView = dynamic(
  () =>
    import("@/components/analytics/analytics-view").then((m) => m.AnalyticsView),
  { ssr: false }
);
const ActivityView = dynamic(
  () =>
    import("@/components/analytics/activity-view").then((m) => m.ActivityView),
  { ssr: false }
);
const TaskDetailModal = dynamic(
  () =>
    import("@/components/task/task-detail-modal").then((m) => m.TaskDetailModal),
  { ssr: false }
);
const CreateTaskModal = dynamic(
  () =>
    import("@/components/task/create-task-modal").then((m) => m.CreateTaskModal),
  { ssr: false }
);
const AiTaskGeneratorModal = dynamic(
  () =>
    import("@/components/ai/ai-task-generator-modal").then(
      (m) => m.AiTaskGeneratorModal
    ),
  { ssr: false }
);
const AiCopilotDrawer = dynamic(
  () =>
    import("@/components/ai/ai-copilot-drawer").then((m) => m.AiCopilotDrawer),
  { ssr: false }
);
const CommandPalette = dynamic(
  () => import("@/components/command-palette").then((m) => m.CommandPalette),
  { ssr: false }
);
const MembersModal = dynamic(
  () =>
    import("@/components/workspace/members-modal").then((m) => m.MembersModal),
  { ssr: false }
);
const ProfileModal = dynamic(
  () =>
    import("@/components/workspace/profile-modal").then((m) => m.ProfileModal),
  { ssr: false }
);
const ProjectSettingsModal = dynamic(
  () =>
    import("@/components/workspace/project-settings-modal").then(
      (m) => m.ProjectSettingsModal
    ),
  { ssr: false }
);

const VALID_TABS: ActiveTab[] = [
  "kanban",
  "backlog",
  "list",
  "calendar",
  "timeline",
  "mytasks",
  "analytics",
  "activity",
];

interface WorkspaceShellProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  initialWorkspaces: WorkspaceItem[];
  initialProjectId?: string | null;
  initialTasks?: TaskItem[];
  initialSprints?: SprintItem[];
}

export function WorkspaceShell({
  user,
  initialWorkspaces,
  initialProjectId = null,
  initialTasks = [],
  initialSprints = [],
}: WorkspaceShellProps) {
  const { showToast } = useToast();
  const { t, locale } = useI18n();
  const searchParams = useSearchParams();
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const lastSyncRef = useRef<number>(0);
  const skippedInitialFetchRef = useRef<boolean>(false);

  const [currentUser, setCurrentUser] = useState(user);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>(initialWorkspaces);

  // Đọc tham số URL đồng bộ giữa Server và Client qua useSearchParams để tránh lỗi Hydration
  const initialProjectParam = searchParams.get("project") || initialProjectId;
  const initialWorkspaceMatch = initialProjectParam
    ? initialWorkspaces.find((w) =>
        w.projects.some((p) => p.id === initialProjectParam)
      )
    : undefined;

  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>(
    initialWorkspaceMatch?.id ?? initialWorkspaces[0]?.id ?? ""
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    () => initialProjectParam || initialWorkspaces[0]?.projects[0]?.id || ""
  );
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [sprints, setSprints] = useState<SprintItem[]>(initialSprints);
  const [savedViews, setSavedViews] = useState<SavedViewItem[]>([]);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(
    initialProjectId
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const tabParam = searchParams.get("tab") as ActiveTab | null;
    return tabParam && VALID_TABS.includes(tabParam) ? tabParam : "kanban";
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>(
    () => searchParams.get("priority") || "ALL"
  );
  const [typeFilter, setTypeFilter] = useState<string>(
    () => searchParams.get("type") || "ALL"
  );
  const [epicFilter, setEpicFilter] = useState<string>(
    () => searchParams.get("epic") || "ALL"
  );
  const [labelFilter, setLabelFilter] = useState<string>(
    () => searchParams.get("label") || "ALL"
  );
  const [assigneeFilter, setAssigneeFilter] = useState<string>(
    () => searchParams.get("assignee") || "ALL"
  );
  const [statusFilter, setStatusFilter] = useState<string>(
    () => searchParams.get("status") || "ALL"
  );
  const [overdueOnly, setOverdueOnly] = useState<boolean>(
    () => searchParams.get("overdue") === "1"
  );
  const [showAllBoardTasks, setShowAllBoardTasks] = useState(false);

  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultStatus, setCreateDefaultStatus] =
    useState<TaskStatusType>("TODO");
  const [createDefaultSprintId, setCreateDefaultSprintId] = useState<string | null>(null);
  const [createDefaultDueDate, setCreateDefaultDueDate] = useState<string>("");
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [trashModalOpen, setTrashModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Đọc trạng thái thu gọn Sidebar từ localStorage sau khi mount để tránh Hydration Mismatch
  useEffect(() => {
    try {
      if (window.localStorage.getItem("lineflow_sidebar_collapsed") === "true") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSidebarCollapsed(true);
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("lineflow_sidebar_collapsed", String(next));
      } catch {
        // Bỏ qua nếu trình duyệt chặn storage
      }
      return next;
    });
  }, []);

  // Phím tắt toàn cục: Alt+A (AI Copilot) và Ctrl+B / Cmd+B (Thu gọn / Mở rộng Sidebar trái)
  useEffect(() => {
    function onGlobalKeyDown(e: KeyboardEvent) {
      if (e.altKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setCopilotOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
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
        handleToggleSidebar();
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [handleToggleSidebar]);

  // Đồng bộ đầy đủ URL query params khi người dùng chuyển dự án, tab hoặc bộ lọc
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (selectedProjectId) params.set("project", selectedProjectId);
    params.set("tab", activeTab);
    if (priorityFilter !== "ALL") params.set("priority", priorityFilter);
    else params.delete("priority");
    if (typeFilter !== "ALL") params.set("type", typeFilter);
    else params.delete("type");
    if (epicFilter !== "ALL") params.set("epic", epicFilter);
    else params.delete("epic");
    if (labelFilter !== "ALL") params.set("label", labelFilter);
    else params.delete("label");
    if (assigneeFilter !== "ALL") params.set("assignee", assigneeFilter);
    else params.delete("assignee");
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    else params.delete("status");
    if (overdueOnly) params.set("overdue", "1");
    else params.delete("overdue");

    const nextQuery = params.toString();
    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`;
    window.history.replaceState(null, "", nextUrl);
  }, [
    selectedProjectId,
    activeTab,
    priorityFilter,
    typeFilter,
    epicFilter,
    labelFilter,
    assigneeFilter,
    statusFilter,
    overdueOnly,
  ]);

  const currentWorkspace = useMemo(
    () => workspaces.find((w) => w.id === selectedWorkspaceId) ?? workspaces[0],
    [workspaces, selectedWorkspaceId]
  );

  const currentProject = useMemo(
    () =>
      currentWorkspace?.projects.find((p) => p.id === selectedProjectId) ??
      currentWorkspace?.projects[0],
    [currentWorkspace, selectedProjectId]
  );

  const loadingTasks = Boolean(currentProject?.id) && loadedProjectId !== currentProject?.id;

  const currentRole = currentWorkspace?.currentUserRole;
  const canEdit = hasPermission(currentRole, "task:edit");
  const canManageProject = hasPermission(currentRole, "project:settings");
  const canManageSprints = hasPermission(currentRole, "sprint:manage");
  const isAdmin = hasPermission(currentRole, "member:manage");

  const projectStatuses = useMemo(
    () => parseProjectStatuses(currentProject?.customStatuses),
    [currentProject?.customStatuses]
  );
  const projectIssueTypes = useMemo(
    () => parseProjectIssueTypes(currentProject?.customIssueTypes),
    [currentProject?.customIssueTypes]
  );

  const fetchTasks = useCallback(async (projectId: string) => {
    if (!projectId) return;
    try {
      const [tasksRes, sprintsRes] = await Promise.all([
        fetch(`/api/tasks?projectId=${projectId}`),
        fetch(`/api/sprints?projectId=${projectId}`),
      ]);
      const [tasksData, sprintsData] = await Promise.all([
        tasksRes.json(),
        sprintsRes.json(),
      ]);
      if (tasksData.tasks) setTasks(tasksData.tasks);
      if (sprintsData.sprints) setSprints(sprintsData.sprints);
    } finally {
      setLoadedProjectId(projectId);
    }
  }, []);

  // Tải danh sách công việc và Sprint mỗi khi chuyển dự án (bỏ qua lần đầu nếu Server đã preload)
  useEffect(() => {
    const projectId = currentProject?.id;
    if (!projectId) return;

    if (!skippedInitialFetchRef.current && projectId === initialProjectId) {
      skippedInitialFetchRef.current = true;
      return;
    }

    let cancelled = false;

    async function loadProjectData() {
      try {
        const [tasksRes, sprintsRes] = await Promise.all([
          fetch(`/api/tasks?projectId=${projectId}`),
          fetch(`/api/sprints?projectId=${projectId}`),
        ]);
        const [tasksData, sprintsData] = await Promise.all([
          tasksRes.json(),
          sprintsRes.json(),
        ]);
        if (cancelled) return;
        if (tasksData.tasks) setTasks(tasksData.tasks);
        if (sprintsData.sprints) setSprints(sprintsData.sprints);
        lastSyncRef.current = Date.now();
      } finally {
        if (!cancelled) setLoadedProjectId(projectId ?? null);
      }
    }

    void loadProjectData();
    return () => {
      cancelled = true;
    };
  }, [currentProject?.id, initialProjectId]);

  // Tải danh sách Saved Views khi đổi Workspace
  useEffect(() => {
    const wsId = currentWorkspace?.id;
    if (!wsId) return;
    let cancelled = false;
    fetch(`/api/views?workspaceId=${encodeURIComponent(wsId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.views) {
          setSavedViews(data.views);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentWorkspace?.id]);

  // Tự làm mới dữ liệu nhẹ nhàng khi người dùng quay lại tab (giãn cách tối thiểu 15 giây)
  useEffect(() => {
    const projectId = currentProject?.id;
    if (!projectId) return;
    if (lastSyncRef.current === 0) {
      lastSyncRef.current = Date.now();
    }

    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      const elapsed = Date.now() - lastSyncRef.current;
      if (elapsed < 15000) return;
      lastSyncRef.current = Date.now();
      void fetchTasks(projectId!);
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [currentProject?.id, fetchTasks]);

  const activeSprint = useMemo(
    () => sprints.find((s) => s.status === "ACTIVE") ?? null,
    [sprints]
  );

  const epics = useMemo(
    () => tasks.filter((t) => t.type === "EPIC"),
    [tasks]
  );

  const availableLabels = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      for (const lb of t.labels ?? []) {
        if (lb.trim()) set.add(lb.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [tasks]);

  // Danh sách công việc của người dùng hiện tại đang quá hạn hoặc đến hạn hôm nay (hiển thị trên Chuông)
  const dueAlertTasks = useMemo(() => {
    const now = new Date();
    const todayKey = formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    return tasks.filter((t) => {
      if (t.assigneeId !== currentUser.id || t.status === "DONE" || !t.dueDate) {
        return false;
      }
      const key = extractDateKey(t.dueDate);
      return Boolean(key && key <= todayKey);
    });
  }, [tasks, currentUser.id]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchQuery =
        !searchQuery.trim() ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.code.toLowerCase().includes(searchQuery.toLowerCase());
      const matchPriority =
        priorityFilter === "ALL" || t.priority === (priorityFilter as TaskPriorityType);
      const matchType =
        typeFilter === "ALL" || (t.type ?? "TASK") === (typeFilter as IssueTypeValue);
      const matchEpic = epicFilter === "ALL" || t.epicId === epicFilter;
      const matchLabel =
        labelFilter === "ALL" || (t.labels ?? []).includes(labelFilter);
      const matchAssignee =
        activeTab === "mytasks"
          ? t.assigneeId === currentUser.id
          : assigneeFilter === "ALL" ||
            (assigneeFilter === "UNASSIGNED"
              ? !t.assigneeId
              : t.assigneeId === assigneeFilter);
      const matchStatus =
        statusFilter === "ALL" || t.status === (statusFilter as TaskStatusType);
      const matchOverdue =
        !overdueOnly || isTaskOverdue(t.dueDate, t.status, projectStatuses);

      // Trên Kanban Board: mặc định tập trung vào Active Sprint (nếu có) trừ khi bật Xem tất cả
      const matchSprintOnBoard =
        activeTab !== "kanban" ||
        showAllBoardTasks ||
        !activeSprint ||
        t.sprintId === activeSprint.id;

      return (
        matchQuery &&
        matchPriority &&
        matchType &&
        matchEpic &&
        matchLabel &&
        matchAssignee &&
        matchStatus &&
        matchOverdue &&
        matchSprintOnBoard
      );
    });
  }, [
    tasks,
    searchQuery,
    priorityFilter,
    typeFilter,
    epicFilter,
    labelFilter,
    assigneeFilter,
    statusFilter,
    overdueOnly,
    activeTab,
    currentUser.id,
    showAllBoardTasks,
    activeSprint,
    projectStatuses,
  ]);

  async function refreshWorkspaces(deletedProjectId?: string) {
    const wsRes = await fetch("/api/workspaces");
    const wsData = await wsRes.json();
    if (wsData.workspaces) {
      setWorkspaces(wsData.workspaces);
      if (deletedProjectId && selectedProjectId === deletedProjectId) {
        const ws = wsData.workspaces.find(
          (w: WorkspaceItem) => w.id === selectedWorkspaceId
        );
        if (ws?.projects[0]) setSelectedProjectId(ws.projects[0].id);
      }
    }
  }

  async function handleCreateWorkspace(name: string) {
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "workspace", workspaceName: name }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? t.common.unknownError, "error");
      return false;
    }
    await refreshWorkspaces();
    if (data.workspace) {
      setSelectedWorkspaceId(data.workspace.id);
      if (data.workspace.projects?.[0]) {
        setSelectedProjectId(data.workspace.projects[0].id);
      }
      showToast(
        locale === "vi"
          ? `Đã tạo Workspace ${data.workspace.name}`
          : `Created Workspace ${data.workspace.name}`,
        "success"
      );
    }
    return true;
  }

  async function handleCreateProject(name: string, key: string) {
    if (!currentWorkspace) return false;
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: currentWorkspace.id,
        name,
        key,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? t.common.unknownError, "error");
      return false;
    }
    if (data.project) {
      await refreshWorkspaces();
      setSelectedProjectId(data.project.id);
      showToast(
        locale === "vi"
          ? `Đã tạo dự án ${data.project.name}`
          : `Created project ${data.project.name}`,
        "success"
      );
    }
    return true;
  }

  async function handleReorderTasks(
    updates: Array<{ id: string; status: TaskStatusType; position: number }>
  ) {
    if (!canEdit || !currentProject) return;
    const updateMap = new Map(updates.map((u) => [u.id, u]));
    // Optimistic UI: cập nhật ngay thứ tự & trạng thái trên Board
    setTasks((prev) => {
      const next = prev.map((t) => {
        const hit = updateMap.get(t.id);
        return hit ? { ...t, status: hit.status, position: hit.position } : t;
      });
      return next.sort((a, b) => a.position - b.position);
    });

    const res = await fetch("/api/tasks/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: currentProject.id, items: updates }),
    });
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
    }
    await fetchTasks(currentProject.id);
  }

  async function handleMoveTask(taskId: string, newStatus: TaskStatusType) {
    if (!canEdit) return;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
    } else {
      showToast(t.task.updatedToast, "success");
    }
    if (currentProject?.id) {
      await fetchTasks(currentProject.id);
    }
  }

  // Đổi hạn chót công việc khi kéo thả trên Lịch tháng (Optimistic UI + rollback nếu lỗi)
  async function handleRescheduleTask(taskId: string, newDateKey: string) {
    if (!canEdit) return;
    const prevTasks = tasks;
    const nextIso = `${newDateKey}T12:00:00.000Z`;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, dueDate: nextIso } : t))
    );

    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dueDate: nextIso }),
    });

    if (!res.ok) {
      setTasks(prevTasks);
      showToast(t.common.unknownError, "error");
      return;
    }
    showToast(
      locale === "vi"
        ? `Đã dời hạn chót sang ngày ${newDateKey}`
        : `Rescheduled due date to ${newDateKey}`,
      "success"
    );
    if (currentProject?.id) {
      await fetchTasks(currentProject.id);
    }
  }

  // Lưu bộ lọc hiện tại thành Saved View
  async function handleSaveCurrentView(name: string, isShared: boolean) {
    if (!currentWorkspace) return false;
    const res = await fetch("/api/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: currentWorkspace.id,
        projectId: currentProject?.id ?? null,
        name,
        isShared,
        filters: {
          searchQuery,
          statusFilter,
          priorityFilter,
          assigneeFilter,
          typeFilter,
          epicFilter,
          labelFilter,
          overdueOnly,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? t.common.unknownError, "error");
      return false;
    }
    setSavedViews((prev) => [data.view, ...prev]);
    showToast(
      locale === "vi" ? `Đã lưu chế độ xem "${name}"` : `Saved view "${name}"`,
      "success"
    );
    return true;
  }

  // Áp dụng toàn bộ bộ lọc từ một Saved View trên Sidebar
  function handleApplySavedView(view: SavedViewItem) {
    const f = view.filters ?? {};
    if (view.projectId && view.projectId !== currentProject?.id) {
      setSelectedProjectId(view.projectId);
    }
    setSearchQuery(f.searchQuery ?? "");
    setStatusFilter(f.statusFilter ?? "ALL");
    setPriorityFilter(f.priorityFilter ?? "ALL");
    setAssigneeFilter(f.assigneeFilter ?? "ALL");
    setTypeFilter(f.typeFilter ?? "ALL");
    setEpicFilter(f.epicFilter ?? "ALL");
    setLabelFilter(f.labelFilter ?? "ALL");
    setOverdueOnly(Boolean(f.overdueOnly));
    setActiveTab("list");
    showToast(
      locale === "vi"
        ? `Đã áp dụng chế độ xem "${view.name}"`
        : `Applied view "${view.name}"`,
      "info"
    );
  }

  // Xóa một Saved View khỏi Sidebar
  async function handleDeleteSavedView(viewId: string) {
    const res = await fetch(`/api/views/${encodeURIComponent(viewId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      showToast(t.common.unknownError, "error");
      return;
    }
    setSavedViews((prev) => prev.filter((v) => v.id !== viewId));
    showToast(
      locale === "vi" ? "Đã xóa chế độ xem đã lưu" : "Deleted saved view",
      "info"
    );
  }

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  // Hiệu ứng GSAP chuyển cảnh mượt mà khi đổi tab hoặc đổi dự án
  useGSAP(
    () => {
      if (loadingTasks) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".gsap-stage", {
          y: 10,
          autoAlpha: 0,
          duration: 0.32,
          ease: "power2.out",
          clearProps: "transform,opacity,visibility",
        });
      });
    },
    { scope: mainContainerRef, dependencies: [activeTab, selectedProjectId, loadingTasks] }
  );

  // Đồng bộ bộ đếm giờ đang chạy (Persistent Worklog Timer) lên Topbar
  const [activeTimer, setActiveTimer] = useState<ActiveWorklogTimer | null>(null);
  const [timerElapsed, setTimerElapsed] = useState(0);
  const [stoppingTimer, setStoppingTimer] = useState(false);

  useEffect(() => {
    const syncInitial = () => {
      const init = getActiveTimer();
      if (init) {
        setActiveTimer(init);
        setTimerElapsed(Math.max(0, Math.floor((Date.now() - init.startedAt) / 1000)));
      }
    };
    const frameId = window.requestAnimationFrame(syncInitial);
    const unsub = subscribeActiveTimer((next) => {
      setActiveTimer(next);
      setTimerElapsed(
        next ? Math.max(0, Math.floor((Date.now() - next.startedAt) / 1000)) : 0
      );
    });
    return () => {
      window.cancelAnimationFrame(frameId);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!activeTimer) return;
    const id = window.setInterval(() => {
      setTimerElapsed(Math.max(0, Math.floor((Date.now() - activeTimer.startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  async function handleStopTopbarTimer() {
    if (!activeTimer || stoppingTimer) return;
    setStoppingTimer(true);
    const snapshot = activeTimer;
    const elapsedSec = Math.max(1, Math.floor((Date.now() - snapshot.startedAt) / 1000));
    const hours = Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10);
    try {
      const res = await fetch(`/api/tasks/${snapshot.taskId}/worklogs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hours,
          note: `Timer (${formatTimerSeconds(elapsedSec)})`,
        }),
      });
      clearActiveTimer();
      if (res.ok) {
        showToast(
          locale === "vi"
            ? `Đã lưu ${hours}h cho ${snapshot.taskCode}`
            : `Logged ${hours}h to ${snapshot.taskCode}`,
          "success"
        );
        if (currentProject?.id) await fetchTasks(currentProject.id);
      } else {
        showToast(t.common.unknownError, "error");
      }
    } finally {
      setStoppingTimer(false);
    }
  }

  function handleToggleTheme() {
    toggleAppTheme();
  }

  return (
    <div className="min-h-screen flex bg-app-canvas text-slate-900 dark:text-zinc-50 relative">
      {/* Vầng sáng Indigo tinh tế ở đỉnh màn hình */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 left-1/2 -translate-x-1/2 w-[720px] h-44 rounded-full bg-gradient-to-r from-indigo-500/12 via-violet-500/8 to-emerald-500/10 blur-3xl z-0"
      />

      <WorkspaceSidebar
        mobileMenuOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        workspaces={workspaces}
        currentWorkspace={currentWorkspace}
        currentProject={currentProject}
        currentUser={currentUser}
        canEdit={canEdit}
        onSelectWorkspace={(wsId) => {
          const ws = workspaces.find((w) => w.id === wsId);
          setSelectedWorkspaceId(wsId);
          if (ws?.projects[0]) setSelectedProjectId(ws.projects[0].id);
        }}
        onSelectProject={(pid) => setSelectedProjectId(pid)}
        onCreateWorkspace={handleCreateWorkspace}
        onCreateProject={handleCreateProject}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenMembers={() => setMembersModalOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onToggleTheme={handleToggleTheme}
        savedViews={savedViews}
        onApplySavedView={handleApplySavedView}
        onDeleteSavedView={handleDeleteSavedView}
      />

      {/* Khu vực nội dung chính */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Topbar Compact Pro 48px */}
        <header className="h-12 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#09090b]/85 glass-surface backdrop-blur-md px-3 lg:px-4 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              aria-label={t.common.openNavigation}
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            {sidebarCollapsed && (
              <button
                type="button"
                aria-label={t.common.expandSidebar}
                title={t.common.expandSidebar}
                onClick={handleToggleSidebar}
                className="hidden lg:inline-flex p-1.5 rounded-md border border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0 flex items-center gap-2">
              {currentProject && (
                <span className="hidden sm:inline-flex font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25">
                  {currentProject.key}
                </span>
              )}
              <h1 className="text-[13.5px] font-semibold tracking-[-0.015em] text-slate-900 dark:text-zinc-50 truncate">
                {currentProject?.name ?? t.nav.noProjectSelected}
              </h1>
              {/* Dải chỉ số nhanh (KPI Strip) chuẩn Compact Pro */}
              {!loadingTasks && tasks.length > 0 && (
                <div className="hidden xl:flex items-center gap-2 ml-1.5 pl-2.5 border-l border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-zinc-400">
                  <span className="tabular-nums">
                    <strong className="font-semibold text-slate-700 dark:text-zinc-200">{tasks.length}</strong>{" "}
                    {t.common.tasks}
                  </span>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                    <strong className="font-semibold">
                      {tasks.filter((item) => isCompletedStatus(item.status, projectStatuses)).length}
                    </strong>{" "}
                    {t.common.done}
                  </span>
                  {tasks.some((item) => isTaskOverdue(item.dueDate, item.status, projectStatuses)) && (
                    <>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span className="tabular-nums text-rose-600 dark:text-rose-400">
                        <strong className="font-semibold">
                          {tasks.filter((item) => isTaskOverdue(item.dueDate, item.status, projectStatuses)).length}
                        </strong>{" "}
                        {t.common.overdue}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Mini pill bộ đếm giờ Worklog đang chạy (hiển thị xuyên suốt mọi màn hình) */}
            {activeTimer && (
              <div className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-lg border border-rose-300/80 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-mono tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => {
                    const hit = tasks.find((item) => item.id === activeTimer.taskId);
                    if (hit) {
                      setSelectedTask(hit);
                    } else {
                      fetch(`/api/tasks/${activeTimer.taskId}`)
                        .then((r) => r.json())
                        .then((d) => {
                          if (d.task) setSelectedTask(d.task);
                        })
                        .catch(() => {});
                    }
                  }}
                  title={activeTimer.taskTitle}
                  className="hover:underline cursor-pointer font-semibold"
                >
                  {activeTimer.taskCode}
                </button>
                <span>{formatTimerSeconds(timerElapsed)}</span>
                <button
                  type="button"
                  disabled={stoppingTimer}
                  onClick={() => void handleStopTopbarTimer()}
                  aria-label={locale === "vi" ? "Dừng bấm giờ và lưu" : "Stop timer and log"}
                  title={locale === "vi" ? "Dừng & lưu Worklog" : "Stop & log worklog"}
                  className="p-1 rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                >
                  <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                </button>
              </div>
            )}
            <NotificationBell
              dueAlertTasks={dueAlertTasks}
              onSelectTaskById={(taskId, projectId) => {
                if (projectId && projectId !== currentProject?.id) {
                  setSelectedProjectId(projectId);
                }
                const found = tasks.find((t) => t.id === taskId);
                if (found) {
                  setSelectedTask(found);
                } else {
                  fetch(`/api/tasks/${taskId}`)
                    .then((r) => r.json())
                    .then((d) => {
                      if (d.task) setSelectedTask(d.task);
                    })
                    .catch(() => {});
                }
              }}
            />
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <button
              type="button"
              aria-label="Open AI Copilot (Alt+A)"
              onClick={() => setCopilotOpen(true)}
              title="AI Copilot (Alt+A)"
              className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-sm shadow-indigo-600/25 text-xs font-semibold inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{t.nav.aiCopilot}</span>
            </button>
            <button
              type="button"
              aria-label={t.nav.trash}
              onClick={() => setTrashModalOpen(true)}
              title={t.nav.trash}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t.nav.projectSettings}
              onClick={() => setSettingsModalOpen(true)}
              title={t.nav.projectSettings}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {canEdit ? (
              <>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.nav.aiBreakdown}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateDefaultStatus(projectStatuses[1]?.id ?? projectStatuses[0]?.id ?? "TODO");
                    setCreateDefaultDueDate("");
                    setCreateModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/25 text-xs font-semibold inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.nav.createTask}</span>
                </button>
              </>
            ) : (
              <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                {t.nav.viewerMode}
              </span>
            )}
          </div>
        </header>

        <WorkspaceFilterBar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          priorityFilter={priorityFilter}
          onPriorityFilterChange={setPriorityFilter}
          assigneeFilter={assigneeFilter}
          onAssigneeFilterChange={setAssigneeFilter}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
          epicFilter={epicFilter}
          onEpicFilterChange={setEpicFilter}
          labelFilter={labelFilter}
          onLabelFilterChange={setLabelFilter}
          overdueOnly={overdueOnly}
          onToggleOverdue={() => setOverdueOnly((v) => !v)}
          activeSprint={activeSprint}
          showAllBoardTasks={showAllBoardTasks}
          onToggleShowAllBoardTasks={() => setShowAllBoardTasks((v) => !v)}
          members={currentWorkspace?.members ?? []}
          epics={epics}
          availableLabels={availableLabels}
          statuses={projectStatuses}
          issueTypes={projectIssueTypes}
          onSaveView={handleSaveCurrentView}
        />

        {/* Nội dung chính chuẩn Compact Pro */}
        <main ref={mainContainerRef} className="flex-1 p-3 lg:p-4 overflow-y-auto">
          {loadingTasks ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-64 rounded-xl bg-slate-200/70 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.06] animate-pulse"
                />
              ))}
            </div>
          ) : activeTab === "kanban" ? (
            <div className="gsap-stage">
              <KanbanBoard
                tasks={filteredTasks}
                canEdit={canEdit}
                statuses={projectStatuses}
                issueTypes={projectIssueTypes}
                wipLimitInProgress={
                  parseWorkflowConfig(currentProject?.workflowConfig).wipLimitInProgress
                }
                onSelectTask={(t) => setSelectedTask(t)}
                onReorderTasks={handleReorderTasks}
                onQuickCreate={(status) => {
                  setCreateDefaultStatus(status);
                  setCreateDefaultSprintId(activeSprint?.id ?? null);
                  setCreateModalOpen(true);
                }}
              />
            </div>
          ) : activeTab === "backlog" && currentProject ? (
            <div className="gsap-stage">
              <BacklogSprintsView
                projectId={currentProject.id}
                sprints={sprints}
                tasks={tasks}
                statuses={projectStatuses}
                issueTypes={projectIssueTypes}
                canEdit={canManageSprints}
                onSelectTask={(t) => setSelectedTask(t)}
                onRefresh={() => fetchTasks(currentProject.id)}
                onQuickCreateInSprint={(sprintId) => {
                  setCreateDefaultStatus(sprintId ? "TODO" : "BACKLOG");
                  setCreateDefaultSprintId(sprintId);
                  setCreateModalOpen(true);
                }}
              />
            </div>
          ) : activeTab === "calendar" ? (
            <div className="gsap-stage">
              <CalendarView
                tasks={filteredTasks}
                sprints={sprints}
                canEdit={canEdit}
                onSelectTask={(t) => setSelectedTask(t)}
                onQuickCreateForDate={(dateKey) => {
                  setCreateDefaultStatus("TODO");
                  setCreateDefaultSprintId(activeSprint?.id ?? null);
                  setCreateDefaultDueDate(dateKey);
                  setCreateModalOpen(true);
                }}
                onRescheduleTask={handleRescheduleTask}
              />
            </div>
          ) : activeTab === "timeline" ? (
            <div className="gsap-stage">
              <TimelineView
                tasks={filteredTasks}
                statuses={projectStatuses}
                issueTypes={projectIssueTypes}
                onSelectTask={(t) => setSelectedTask(t)}
              />
            </div>
          ) : activeTab === "list" || activeTab === "mytasks" ? (
            <div className="gsap-stage">
              <ListView
                tasks={filteredTasks}
                sprints={sprints}
                statuses={projectStatuses}
                issueTypes={projectIssueTypes}
                projectId={currentProject?.id}
                projectKey={currentProject?.key}
                canEdit={canEdit}
                onSelectTask={(t) => setSelectedTask(t)}
                onMoveTask={handleMoveTask}
                onBulkUpdated={async () => {
                  if (currentProject?.id) await fetchTasks(currentProject.id);
                }}
              />
            </div>
          ) : activeTab === "activity" && currentProject ? (
            <div className="gsap-stage">
              <ActivityView
                projectId={currentProject.id}
                onOpenTaskById={(taskId) => {
                  const found = tasks.find((t) => t.id === taskId);
                  if (found) setSelectedTask(found);
                }}
              />
            </div>
          ) : currentProject ? (
            <div className="gsap-stage">
              <AnalyticsView
                projectId={currentProject.id}
                tasks={tasks}
                sprints={sprints}
                statuses={projectStatuses}
                members={currentWorkspace?.members ?? []}
              />
            </div>
          ) : null}
        </main>
      </div>

      {/* Các hộp thoại Modal & Command Palette (chỉ mount khi mở để tối ưu bộ nhớ) */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          allTasks={tasks}
          sprints={sprints}
          members={currentWorkspace?.members ?? []}
          statuses={projectStatuses}
          issueTypes={projectIssueTypes}
          currentUserId={currentUser.id}
          isAdmin={currentWorkspace?.currentUserRole === "ADMIN"}
          canEdit={canEdit}
          onClose={() => setSelectedTask(null)}
          onUpdated={async () => {
            if (currentProject?.id) await fetchTasks(currentProject.id);
          }}
        />
      )}

      {currentProject && createModalOpen && (
        <CreateTaskModal
          open={createModalOpen}
          defaultStatus={createDefaultStatus}
          defaultSprintId={createDefaultSprintId}
          defaultDueDate={createDefaultDueDate}
          projectId={currentProject.id}
          members={currentWorkspace?.members ?? []}
          sprints={sprints}
          epics={epics}
          statuses={projectStatuses}
          issueTypes={projectIssueTypes}
          onClose={() => setCreateModalOpen(false)}
          onCreated={async () => {
            await fetchTasks(currentProject.id);
          }}
        />
      )}

      {currentProject && aiModalOpen && (
        <AiTaskGeneratorModal
          open={aiModalOpen}
          projectId={currentProject.id}
          projectName={currentProject.name}
          sprints={sprints}
          onClose={() => setAiModalOpen(false)}
          onCreated={async () => {
            await fetchTasks(currentProject.id);
          }}
        />
      )}

      {currentProject && copilotOpen && (
        <AiCopilotDrawer
          open={copilotOpen}
          projectId={currentProject.id}
          projectName={currentProject.name}
          canEdit={canEdit}
          onClose={() => setCopilotOpen(false)}
          onTasksMutated={async () => {
            await fetchTasks(currentProject.id);
          }}
          onOpenTaskById={(taskId) => {
            const found = tasks.find((t) => t.id === taskId);
            if (found) {
              setSelectedTask(found);
              setCopilotOpen(false);
            } else {
              fetch(`/api/tasks/${taskId}`)
                .then((r) => r.json())
                .then((d) => {
                  if (d.task) {
                    setSelectedTask(d.task);
                    setCopilotOpen(false);
                  }
                })
                .catch(() => {});
            }
          }}
        />
      )}

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        projects={currentWorkspace?.projects ?? []}
        tasks={tasks}
        canEdit={canEdit}
        onSelectProject={(pid) => setSelectedProjectId(pid)}
        onSelectTask={(t) => setSelectedTask(t)}
        onOpenCreateTask={() => setCreateModalOpen(true)}
        onOpenAiModal={() => setAiModalOpen(true)}
        onToggleTheme={handleToggleTheme}
      />

      {currentWorkspace && membersModalOpen && (
        <MembersModal
          open={membersModalOpen}
          workspaceId={currentWorkspace.id}
          workspaceName={currentWorkspace.name}
          currentUserId={currentUser.id}
          currentUserRole={currentWorkspace.currentUserRole}
          isAdmin={isAdmin}
          members={currentWorkspace.members}
          onClose={() => setMembersModalOpen(false)}
          onUpdated={refreshWorkspaces}
        />
      )}

      {currentProject && trashModalOpen && (
        <TrashModal
          open={trashModalOpen}
          projectId={currentProject.id}
          projectName={currentProject.name}
          canEdit={hasPermission(currentRole, "task:restore")}
          isAdmin={isAdmin}
          onClose={() => setTrashModalOpen(false)}
          onRestored={async () => {
            await fetchTasks(currentProject.id);
          }}
        />
      )}

      {currentWorkspace && settingsModalOpen && (
        <ProjectSettingsModal
          open={settingsModalOpen}
          workspace={currentWorkspace}
          project={currentProject}
          isAdmin={isAdmin}
          canEdit={canManageProject}
          onClose={() => setSettingsModalOpen(false)}
          onUpdated={refreshWorkspaces}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          open={profileModalOpen}
          user={currentUser}
          onClose={() => setProfileModalOpen(false)}
          onUpdated={(updated) => {
            setCurrentUser((prev) => ({
              ...prev,
              name: updated.name,
              image: updated.avatarUrl,
            }));
          }}
        />
      )}
    </div>
  );
}
