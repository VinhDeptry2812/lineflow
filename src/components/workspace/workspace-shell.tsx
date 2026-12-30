"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Bot,
  ChevronRight,
  Loader2,
  Menu,
  PanelLeftOpen,
  Plus,
  Settings,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import {
  SavedViewItem,
  SprintItem,
  TaskItem,
  TaskStatusType,
  WorkspaceItem,
} from "@/types/app";
import { KanbanBoard } from "@/components/board/kanban-board";
import { ListView } from "@/components/board/list-view";
import { NotificationBell } from "@/components/workspace/notification-bell";
import { WorkspaceSidebar } from "@/components/workspace/workspace-sidebar";
import { WorkspaceFilterBar } from "@/components/workspace/workspace-filter-bar";
import { useToast } from "@/components/ui/toast";
import { isTaskOverdue } from "@/lib/utils";
import { toggleAppTheme } from "@/lib/theme";
import { parseWorkflowConfig } from "@/lib/workflow";
import { hasPermission } from "@/lib/permissions";
import {
  isCompletedStatus,
  parseProjectIssueTypes,
  parseProjectStatuses,
} from "@/lib/project-schema";
import { formatTimerSeconds } from "@/lib/worklog-timer";
import { MOTION } from "@/lib/motion";
import { useI18n } from "@/components/providers/i18n-provider";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { useWorkspaceFilters } from "@/hooks/use-workspace-filters";
import { useWorklogTimerBar } from "@/hooks/use-worklog-timer-bar";
import { useTaskMutations } from "@/hooks/use-task-mutations";
import { useBoardSync } from "@/hooks/use-board-sync";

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
  initialTotalTaskCount?: number;
  initialNextCursor?: string | null;
}

export function WorkspaceShell({
  user,
  initialWorkspaces,
  initialProjectId = null,
  initialTasks = [],
  initialSprints = [],
  initialTotalTaskCount = initialTasks.length,
  initialNextCursor = null,
}: WorkspaceShellProps) {
  const { showToast } = useToast();
  const { t, locale } = useI18n();
  const searchParams = useSearchParams();
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const skippedInitialFetchRef = useRef<boolean>(false);

  const [currentUser, setCurrentUser] = useState(user);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>(initialWorkspaces);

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
  const [totalTaskCount, setTotalTaskCount] = useState<number>(
    initialTotalTaskCount
  );
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loadingMoreTasks, setLoadingMoreTasks] = useState(false);
  const [sprints, setSprints] = useState<SprintItem[]>(initialSprints);
  const [savedViews, setSavedViews] = useState<SavedViewItem[]>([]);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(
    initialProjectId
  );

  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [taskDetailFullView, setTaskDetailFullView] = useState(false);
  const handledDeepLinkTaskRef = useRef<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultStatus, setCreateDefaultStatus] =
    useState<TaskStatusType>("TODO");
  const [createDefaultSprintId, setCreateDefaultSprintId] = useState<
    string | null
  >(null);
  const [createDefaultDueDate, setCreateDefaultDueDate] = useState<string>("");
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotMounted, setCopilotMounted] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [trashModalOpen, setTrashModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDraggingKanban, setIsDraggingKanban] = useState(false);

  const openCopilot = useCallback(() => {
    setCopilotMounted(true);
    setCopilotOpen(true);
  }, []);

  // Đồng bộ tham số ?task=CODE lên thanh địa chỉ mà không reload trang hay làm mất vị trí cuộn Kanban
  const syncTaskUrlParam = useCallback((taskCode: string | null) => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (taskCode) {
        url.searchParams.set("task", taskCode);
      } else {
        url.searchParams.delete("task");
      }
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(null, "", nextUrl);
    } catch {
      // Bỏ qua nếu môi trường không hỗ trợ History API
    }
  }, []);

  // Mở chi tiết công việc (mặc định Center Modal để duyệt nhanh, hoặc Full View khi vào từ link chia sẻ)
  const openTaskDetail = useCallback(
    (task: TaskItem, options?: { fullView?: boolean }) => {
      // Đánh dấu trước khi đồng bộ URL để tránh useEffect Deep-Link nhận nhầm là mở từ link ngoài
      handledDeepLinkTaskRef.current = task.code;
      setSelectedTask(task);
      setTaskDetailFullView(Boolean(options?.fullView));
      syncTaskUrlParam(task.code);
    },
    [syncTaskUrlParam]
  );

  // Đóng chi tiết công việc và dọn sạch ?task khỏi URL
  const closeTaskDetail = useCallback(() => {
    handledDeepLinkTaskRef.current = null;
    setSelectedTask(null);
    setTaskDetailFullView(false);
    syncTaskUrlParam(null);
  }, [syncTaskUrlParam]);

  // Hỗ trợ Deep-Link (?task=LF-12): tự mở thẳng chi tiết công việc ở chế độ Full View khi truy cập từ link chia sẻ
  const urlTaskParam = searchParams.get("task")?.trim() || null;
  useEffect(() => {
    if (!urlTaskParam) return;
    if (handledDeepLinkTaskRef.current === urlTaskParam) return;

    const normalized = urlTaskParam.toLowerCase();
    const localHit = tasks.find(
      (item) =>
        item.code.toLowerCase() === normalized || item.id === urlTaskParam
    );
    if (localHit) {
      handledDeepLinkTaskRef.current = urlTaskParam;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      openTaskDetail(localHit, { fullView: true });
      return;
    }

    let cancelled = false;
    handledDeepLinkTaskRef.current = urlTaskParam;
    const projectHint = selectedProjectId
      ? `?projectId=${encodeURIComponent(selectedProjectId)}`
      : "";
    fetch(`/api/tasks/${encodeURIComponent(urlTaskParam)}${projectHint}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.task) return;
        const fetched = data.task as TaskItem & {
          project?: { id?: string; workspaceId?: string };
        };
        if (
          fetched.project?.workspaceId &&
          fetched.project.workspaceId !== selectedWorkspaceId
        ) {
          setSelectedWorkspaceId(fetched.project.workspaceId);
        }
        if (fetched.projectId && fetched.projectId !== selectedProjectId) {
          setSelectedProjectId(fetched.projectId);
        }
        openTaskDetail(fetched, { fullView: true });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [
    urlTaskParam,
    tasks,
    selectedProjectId,
    selectedWorkspaceId,
    openTaskDetail,
  ]);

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
        setCopilotMounted(true);
        setCopilotOpen((prev) => !prev);
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "b"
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
        handleToggleSidebar();
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [handleToggleSidebar]);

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

  const loadingTasks =
    Boolean(currentProject?.id) && loadedProjectId !== currentProject?.id;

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

  const activeSprint = useMemo(
    () => sprints.find((s) => s.status === "ACTIVE") ?? null,
    [sprints]
  );

  // Hook tách gọn toàn bộ bộ lọc, chuyển 8 góc nhìn và đồng bộ URL
  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    priorityFilter,
    setPriorityFilter,
    typeFilter,
    setTypeFilter,
    epicFilter,
    setEpicFilter,
    labelFilter,
    setLabelFilter,
    assigneeFilter,
    setAssigneeFilter,
    statusFilter,
    setStatusFilter,
    overdueOnly,
    setOverdueOnly,
    showAllBoardTasks,
    setShowAllBoardTasks,
    epics,
    availableLabels,
    dueAlertTasks,
    filteredTasks,
    applySavedViewFilters,
  } = useWorkspaceFilters({
    searchParams,
    selectedProjectId,
    tasks,
    activeSprint,
    projectStatuses,
    currentUserId: currentUser.id,
  });

  const fetchTasks = useCallback(async (projectId: string) => {
    if (!projectId) return;
    try {
      const [tasksRes, sprintsRes] = await Promise.all([
        fetch(`/api/tasks?projectId=${projectId}&limit=150`),
        fetch(`/api/sprints?projectId=${projectId}`),
      ]);
      const [tasksData, sprintsData] = await Promise.all([
        tasksRes.json(),
        sprintsRes.json(),
      ]);
      if (tasksData.tasks) {
        setTasks(tasksData.tasks);
        setTotalTaskCount(
          typeof tasksData.totalCount === "number"
            ? tasksData.totalCount
            : tasksData.tasks.length
        );
        setNextCursor(tasksData.nextCursor ?? null);
      }
      if (sprintsData.sprints) setSprints(sprintsData.sprints);
    } finally {
      setLoadedProjectId(projectId);
    }
  }, []);

  // Tải thêm trang công việc tiếp theo khi dự án vượt giới hạn trang ban đầu
  async function handleLoadMoreTasks() {
    if (!currentProject?.id || !nextCursor || loadingMoreTasks) return;
    setLoadingMoreTasks(true);
    try {
      const params = new URLSearchParams({
        projectId: currentProject.id,
        limit: "150",
        cursor: nextCursor,
      });
      const res = await fetch(`/api/tasks?${params.toString()}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.tasks)) {
        setTasks((prev) => {
          const existingIds = new Set(prev.map((item) => item.id));
          const appended = (data.tasks as TaskItem[]).filter(
            (item) => !existingIds.has(item.id)
          );
          return [...prev, ...appended];
        });
        setNextCursor(data.nextCursor ?? null);
        if (typeof data.totalCount === "number") {
          setTotalTaskCount(data.totalCount);
        }
      }
    } finally {
      setLoadingMoreTasks(false);
    }
  }

  // Tải danh sách công việc và Sprint mỗi khi chuyển dự án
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
          fetch(`/api/tasks?projectId=${projectId}&limit=150`),
          fetch(`/api/sprints?projectId=${projectId}`),
        ]);
        const [tasksData, sprintsData] = await Promise.all([
          tasksRes.json(),
          sprintsRes.json(),
        ]);
        if (cancelled) return;
        if (tasksData.tasks) {
          setTasks(tasksData.tasks);
          setTotalTaskCount(
            typeof tasksData.totalCount === "number"
              ? tasksData.totalCount
              : tasksData.tasks.length
          );
          setNextCursor(tasksData.nextCursor ?? null);
        }
        if (sprintsData.sprints) setSprints(sprintsData.sprints);
      } finally {
        if (!cancelled) setLoadedProjectId(projectId ?? null);
      }
    }

    void loadProjectData();
    return () => {
      cancelled = true;
    };
  }, [currentProject?.id, initialProjectId]);

  // Đồng bộ Realtime nhẹ (Smart Incremental Sync) giữa nhiều thành viên trên cùng dự án
  const { syncStatusLabel } = useBoardSync({
    projectId: currentProject?.id,
    paused: isDraggingKanban || loadingTasks,
    locale,
    setTasks,
    setTotalTaskCount,
    onFullRefresh: fetchTasks,
  });

  // Tải danh sách chế độ xem đã lưu (Saved Views) theo Workspace
  useEffect(() => {
    const wsId = currentWorkspace?.id;
    if (!wsId) return;
    let cancelled = false;
    fetch(`/api/views?workspaceId=${encodeURIComponent(wsId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && Array.isArray(d.views)) {
          setSavedViews(d.views);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentWorkspace?.id]);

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

  // Hook gom toàn bộ thao tác tạo Workspace/Project & kéo-thả/di chuyển Task
  const {
    handleCreateWorkspace,
    handleCreateProject,
    handleReorderTasks,
    handleMoveTask,
    handleRescheduleTask,
  } = useTaskMutations({
    canEdit,
    locale,
    unknownErrorMessage: t.common.unknownError,
    updatedToastMessage: t.task.updatedToast,
    currentWorkspace,
    currentProject,
    tasks,
    setTasks,
    setSelectedWorkspaceId,
    setSelectedProjectId,
    refreshWorkspaces,
    fetchTasks,
    showToast,
  });

  // Hook đồng bộ đồng hồ bấm giờ Worklog chạy ngầm lên Topbar
  const { activeTimer, timerElapsed, stoppingTimer, handleStopTopbarTimer } =
    useWorklogTimerBar({
      locale,
      unknownErrorMessage: t.common.unknownError,
      currentProjectId: currentProject?.id,
      showToast,
      onRefreshTasks: fetchTasks,
    });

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

  function handleApplySavedView(view: SavedViewItem) {
    if (view.projectId && view.projectId !== currentProject?.id) {
      setSelectedProjectId(view.projectId);
    }
    applySavedViewFilters(view);
    showToast(
      locale === "vi"
        ? `Đã áp dụng chế độ xem "${view.name}"`
        : `Applied view "${view.name}"`,
      "info"
    );
  }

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

  // Hiệu ứng GSAP 60fps chuyển cảnh mượt & stagger nhẹ 25ms khi đổi góc nhìn hoặc dự án
  useGSAP(
    () => {
      if (loadingTasks) return;
      const scope = mainContainerRef.current;
      if (!scope) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".gsap-stage", {
          y: 6,
          autoAlpha: 0,
          duration: MOTION.base,
          ease: MOTION.easeOut,
          clearProps: "transform,opacity,visibility",
        });

        const staggerNodes = Array.from(
          scope.querySelectorAll(".gsap-stagger-item")
        ).slice(0, MOTION.maxStaggerItems);
        if (staggerNodes.length > 0) {
          gsap.from(staggerNodes, {
            y: 8,
            opacity: 0,
            duration: MOTION.base,
            stagger: MOTION.stagger,
            ease: MOTION.easeOut,
            clearProps: "transform,opacity",
          });
        }
      });
    },
    {
      scope: mainContainerRef,
      dependencies: [activeTab, selectedProjectId, loadingTasks],
    }
  );

  const doneCount = useMemo(
    () =>
      tasks.filter((item) => isCompletedStatus(item.status, projectStatuses))
        .length,
    [tasks, projectStatuses]
  );

  const overdueCount = useMemo(
    () =>
      tasks.filter((item) =>
        isTaskOverdue(item.dueDate, item.status, projectStatuses)
      ).length,
    [tasks, projectStatuses]
  );

  const hasMoreTasks = Boolean(nextCursor && tasks.length < totalTaskCount);

  return (
    <div className="min-h-screen flex bg-app-canvas text-slate-900 dark:text-zinc-50 relative">
      {/* Vầng sáng Indigo tinh tế ở đỉnh màn hình */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 left-1/2 -translate-x-1/2 w-[680px] h-40 rounded-full bg-indigo-500/8 dark:bg-indigo-500/12 blur-3xl z-0"
      />

      <WorkspaceSidebar
        mobileMenuOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          if (selectedTask) closeTaskDetail();
        }}
        workspaces={workspaces}
        currentWorkspace={currentWorkspace}
        currentProject={currentProject}
        currentUser={currentUser}
        canEdit={canEdit}
        onSelectWorkspace={(wsId) => {
          const ws = workspaces.find((w) => w.id === wsId);
          setSelectedWorkspaceId(wsId);
          if (ws?.projects[0]) setSelectedProjectId(ws.projects[0].id);
          if (selectedTask) closeTaskDetail();
        }}
        onSelectProject={(pid) => {
          setSelectedProjectId(pid);
          if (selectedTask) closeTaskDetail();
        }}
        onCreateWorkspace={handleCreateWorkspace}
        onCreateProject={handleCreateProject}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenMembers={() => setMembersModalOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onToggleTheme={toggleAppTheme}
        savedViews={savedViews}
        onApplySavedView={handleApplySavedView}
        onDeleteSavedView={handleDeleteSavedView}
      />

      {/* Khu vực nội dung chính */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Topbar Linear tối giản 52px: Breadcrumb bên trái · Cụm AI subtle + 1 nút Primary Indigo duy nhất bên phải */}
        <header className="h-[52px] border-b border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#09090b]/85 glass-surface backdrop-blur-md px-3 lg:px-5 flex items-center justify-between gap-3 sticky top-0 z-30">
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
            <div className="min-w-0 flex items-center gap-1.5">
              {currentProject && (
                <span className="hidden sm:inline-flex font-mono text-micro font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25 shrink-0">
                  {currentProject.key}
                </span>
              )}
              <h1 className="text-sm font-semibold tracking-[-0.015em] text-slate-900 dark:text-zinc-50 truncate">
                {currentProject?.name ?? t.nav.noProjectSelected}
              </h1>
              <ChevronRight
                className="hidden md:block w-3.5 h-3.5 text-slate-400 dark:text-zinc-600 shrink-0"
                aria-hidden="true"
              />
              <span className="hidden md:inline text-control font-medium text-slate-500 dark:text-zinc-400 truncate">
                {t.nav.tabs[activeTab]}
              </span>

              {!loadingTasks && totalTaskCount > 0 && (
                <div className="hidden xl:flex items-center gap-2 ml-2 pl-2.5 border-l border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-zinc-400 shrink-0">
                  <span className="tabular-nums">
                    <strong className="font-semibold text-slate-700 dark:text-zinc-200">
                      {totalTaskCount}
                    </strong>{" "}
                    {t.common.tasks}
                  </span>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                    <strong className="font-semibold">{doneCount}</strong>{" "}
                    {t.common.done}
                  </span>
                  {overdueCount > 0 && (
                    <>
                      <span aria-hidden="true" className="opacity-40">
                        ·
                      </span>
                      <span className="tabular-nums text-rose-600 dark:text-rose-400">
                        <strong className="font-semibold">{overdueCount}</strong>{" "}
                        {t.common.overdue}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mini pill bộ đếm giờ Worklog đang chạy */}
            {activeTimer && (
              <div className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg border border-rose-300/80 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-micro font-mono tabular-nums">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => {
                    const hit = tasks.find(
                      (item) => item.id === activeTimer.taskId
                    );
                    if (hit) {
                      openTaskDetail(hit);
                    } else {
                      fetch(`/api/tasks/${activeTimer.taskId}`)
                        .then((r) => r.json())
                        .then((d) => {
                          if (d.task) openTaskDetail(d.task);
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
                  aria-label={
                    locale === "vi"
                      ? "Dừng bấm giờ và lưu"
                      : "Stop timer and log"
                  }
                  title={
                    locale === "vi" ? "Dừng & lưu Worklog" : "Stop & log worklog"
                  }
                  className="p-1 rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                >
                  <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Cụm tiện ích trung tính */}
            <NotificationBell
              dueAlertTasks={dueAlertTasks}
              onSelectTaskById={(taskId, projectId) => {
                if (projectId && projectId !== currentProject?.id) {
                  setSelectedProjectId(projectId);
                }
                const found = tasks.find((item) => item.id === taskId);
                if (found) {
                  openTaskDetail(found);
                } else {
                  fetch(`/api/tasks/${taskId}`)
                    .then((r) => r.json())
                    .then((d) => {
                      if (d.task) openTaskDetail(d.task);
                    })
                    .catch(() => {});
                }
              }}
            />
            <button
              type="button"
              aria-label={t.nav.trash}
              onClick={() => setTrashModalOpen(true)}
              title={t.nav.trash}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t.nav.projectSettings}
              onClick={() => setSettingsModalOpen(true)}
              title={t.nav.projectSettings}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>
            <LanguageSwitcher className="hidden sm:inline-flex" />

            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-white/10 mx-0.5"
            />

            {/* Cụm AI liền kề dạng Subtle (không tranh màu với nút Primary Indigo) */}
            <button
              type="button"
              aria-label="Open AI Copilot (Alt+A)"
              onClick={openCopilot}
              title="AI Copilot (Alt+A)"
              className="h-8 px-2.5 rounded-lg btn-ai-subtle text-control font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{t.nav.aiCopilot}</span>
            </button>

            {canEdit ? (
              <>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(true)}
                  title={t.nav.aiBreakdown}
                  className="h-8 px-2.5 rounded-lg btn-ai-subtle text-control font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden xl:inline">{t.nav.aiBreakdown}</span>
                </button>
                {/* 1 nút Primary Indigo duy nhất trên toàn bộ Topbar */}
                <button
                  type="button"
                  onClick={() => {
                    setCreateDefaultStatus(
                      projectStatuses[1]?.id ?? projectStatuses[0]?.id ?? "TODO"
                    );
                    setCreateDefaultDueDate("");
                    setCreateModalOpen(true);
                  }}
                  className="h-8 px-3 rounded-lg btn-primary text-control font-semibold inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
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
          totalMatchedCount={filteredTasks.length}
          totalProjectCount={totalTaskCount}
          syncStatusLabel={syncStatusLabel}
        />

        {/* Nội dung chính */}
        <main ref={mainContainerRef} className="flex-1 p-3 lg:p-5 overflow-y-auto">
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
                  parseWorkflowConfig(currentProject?.workflowConfig)
                    .wipLimitInProgress
                }
                onSelectTask={(task) => openTaskDetail(task)}
                onReorderTasks={handleReorderTasks}
                onDraggingChange={setIsDraggingKanban}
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
                onSelectTask={(task) => openTaskDetail(task)}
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
                onSelectTask={(task) => openTaskDetail(task)}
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
                onSelectTask={(task) => openTaskDetail(task)}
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
                onSelectTask={(task) => openTaskDetail(task)}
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
                  const found = tasks.find((item) => item.id === taskId);
                  if (found) openTaskDetail(found);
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

          {/* Thanh phân trang Tải thêm khi dự án có nhiều hơn số công việc đã nạp */}
          {!loadingTasks && hasMoreTasks && (
            <div className="mt-4 flex items-center justify-center">
              <button
                type="button"
                disabled={loadingMoreTasks}
                onClick={() => void handleLoadMoreTasks()}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:border-indigo-400/60 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-2 tactile-press cursor-pointer"
              >
                {loadingMoreTasks && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {locale === "vi"
                    ? `Tải thêm công việc (đang hiện ${tasks.length}/${totalTaskCount})`
                    : `Load more tasks (showing ${tasks.length}/${totalTaskCount})`}
                </span>
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Các hộp thoại Modal & Command Palette */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          allTasks={tasks}
          sprints={sprints}
          members={currentWorkspace?.members ?? []}
          statuses={projectStatuses}
          issueTypes={projectIssueTypes}
          currentUserId={currentUser.id}
          isAdmin={isAdmin}
          canEdit={canEdit}
          isFullView={taskDetailFullView}
          onToggleFullView={() => setTaskDetailFullView((prev) => !prev)}
          sidebarCollapsed={sidebarCollapsed}
          projectName={currentProject?.name}
          onClose={closeTaskDetail}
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

      {/* Giữ AiCopilotDrawer mount sau lần mở đầu để phát trọn vẹn exit animation GSAP 2 chiều */}
      {currentProject && copilotMounted && (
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
            const found = tasks.find((item) => item.id === taskId);
            if (found) {
              openTaskDetail(found);
              setCopilotOpen(false);
            } else {
              fetch(`/api/tasks/${taskId}`)
                .then((r) => r.json())
                .then((d) => {
                  if (d.task) {
                    openTaskDetail(d.task);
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
        onSelectTask={(task) => openTaskDetail(task)}
        onOpenCreateTask={() => setCreateModalOpen(true)}
        onOpenAiModal={() => setAiModalOpen(true)}
        onToggleTheme={toggleAppTheme}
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
