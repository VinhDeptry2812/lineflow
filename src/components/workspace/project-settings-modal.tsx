"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BellRing,
  FolderKanban,
  Kanban,
  Layers,
  Loader2,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { ProjectItem, WorkspaceItem } from "@/types/app";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { useI18n } from "@/components/providers/i18n-provider";
import { parseWorkflowConfig, ProjectWorkflowConfig } from "@/lib/workflow";
import {
  parseProjectIssueTypes,
  parseProjectStatuses,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
  SCHEMA_COLOR_META,
  SchemaColorKey,
  slugifySchemaId,
  StatusCategory,
  WORKFLOW_PRESETS,
} from "@/lib/project-schema";
import {
  animateModalEnter,
  animateModalExit,
  animateTabPanelEnter,
  MOTION,
  shouldReduceMotion,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

interface ProjectSettingsModalProps {
  open: boolean;
  workspace: WorkspaceItem;
  project: ProjectItem | undefined;
  isAdmin: boolean;
  canEdit: boolean; // Quyền project:settings (MANAGER / ADMIN / OWNER)
  onClose: () => void;
  onUpdated: (deletedProjectId?: string) => Promise<void>;
}

type SettingsTab = "general" | "statuses" | "types" | "integrations" | "danger";

const COLOR_OPTIONS = (Object.keys(SCHEMA_COLOR_META) as SchemaColorKey[]).map(
  (k) => ({
    value: k,
    label: SCHEMA_COLOR_META[k].label,
    dotClass: SCHEMA_COLOR_META[k].dot,
  })
);

const CATEGORY_OPTIONS: Array<{ value: StatusCategory; label: string }> = [
  { value: "BACKLOG", label: "Backlog" },
  { value: "UNSTARTED", label: "Unstarted (To Do)" },
  { value: "STARTED", label: "Started (Active)" },
  { value: "COMPLETED", label: "Completed (Done)" },
];

// Modal cài đặt Workspace & Dự án bố cục 2 cột kiểu Linear / Notion
export function ProjectSettingsModal(props: ProjectSettingsModalProps) {
  if (!props.open) return null;
  return (
    <ProjectSettingsModalContent
      key={`${props.workspace.id}-${props.project?.id ?? "none"}`}
      {...props}
    />
  );
}

function ProjectSettingsModalContent({
  workspace,
  project,
  isAdmin,
  canEdit,
  onClose,
  onUpdated,
}: ProjectSettingsModalProps) {
  const { showToast } = useToast();
  const { locale, t } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");

  const backdropRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const hasPositionedIndicatorRef = useRef(false);
  const closingRef = useRef(false);

  const [wsName, setWsName] = useState(workspace.name);
  const [projName, setProjName] = useState(project?.name ?? "");
  const [projKey, setProjKey] = useState(project?.key ?? "");
  const [projDesc, setProjDesc] = useState(project?.description ?? "");

  const [wfConfig, setWfConfig] = useState<ProjectWorkflowConfig>(() =>
    parseWorkflowConfig(project?.workflowConfig)
  );
  const [wipInput, setWipInput] = useState<string>(() => {
    const parsed = parseWorkflowConfig(project?.workflowConfig);
    return parsed.wipLimitInProgress ? String(parsed.wipLimitInProgress) : "";
  });

  // Trạng thái tùy biến & Loại công việc tùy biến
  const [statuses, setStatuses] = useState<ProjectStatusConfig[]>(() =>
    parseProjectStatuses(project?.customStatuses)
  );
  const [issueTypes, setIssueTypes] = useState<ProjectIssueTypeConfig[]>(() =>
    parseProjectIssueTypes(project?.customIssueTypes)
  );

  // Dữ liệu ánh xạ di chuyển khi xóa Status / Type đang có công việc sử dụng
  const [missingStatusMigrations, setMissingStatusMigrations] = useState<
    Array<{ status: string; count: number }>
  >([]);
  const [missingTypeMigrations, setMissingTypeMigrations] = useState<
    Array<{ type: string; count: number }>
  >([]);
  const [statusMigrations, setStatusMigrations] = useState<Record<string, string>>({});
  const [typeMigrations, setTypeMigrations] = useState<Record<string, string>>({});

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Cấu hình tích hợp Outgoing Discord Webhook & Telegram Bot
  const initialInt = project?.integrationsSummary;
  const [discordEnabled, setDiscordEnabled] = useState<boolean>(
    Boolean(initialInt?.discord.enabled)
  );
  const [discordWebhookInput, setDiscordWebhookInput] = useState("");
  const [clearDiscordSecret, setClearDiscordSecret] = useState(false);
  const [telegramEnabled, setTelegramEnabled] = useState<boolean>(
    Boolean(initialInt?.telegram.enabled)
  );
  const [telegramTokenInput, setTelegramTokenInput] = useState("");
  const [telegramChatId, setTelegramChatId] = useState(
    initialInt?.telegram.chatId ?? ""
  );
  const [clearTelegramSecret, setClearTelegramSecret] = useState(false);
  const [notifyTaskCreated, setNotifyTaskCreated] = useState<boolean>(
    initialInt?.events.taskCreated ?? true
  );
  const [notifyStatusChanged, setNotifyStatusChanged] = useState<boolean>(
    initialInt?.events.taskStatusChanged ?? true
  );
  const [notifySprintCompleted, setNotifySprintCompleted] = useState<boolean>(
    initialInt?.events.sprintCompleted ?? true
  );
  const [testingChannel, setTestingChannel] = useState<
    "discord" | "telegram" | null
  >(null);

  const canDeleteProject = Boolean(
    isAdmin && project && workspace.projects.length > 1
  );

  // Đóng modal có chạy hoạt ảnh GSAP 2 chiều mượt
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    animateModalExit(backdropRef.current, surfaceRef.current, onClose);
  }, [onClose]);

  // Hiệu ứng mở modal khi mount
  useGSAP(
    () => {
      animateModalEnter(backdropRef.current, surfaceRef.current);
    },
    { scope: backdropRef }
  );

  // Hiệu ứng trượt thanh chỉ báo dọc ở Sidebar trái & chuyển cảnh nội dung cột phải
  useGSAP(
    () => {
      animateTabPanelEnter(panelRef.current);

      const nav = navRef.current;
      const indicator = indicatorRef.current;
      if (!nav || !indicator) return;
      const activeBtn = nav.querySelector<HTMLButtonElement>(
        `[data-settings-tab="${activeTab}"]`
      );
      if (!activeBtn) return;

      const targetY = activeBtn.offsetTop + 6;
      const targetHeight = Math.max(16, activeBtn.offsetHeight - 12);

      if (shouldReduceMotion() || !hasPositionedIndicatorRef.current) {
        gsap.set(indicator, { y: targetY, height: targetHeight, opacity: 1 });
        hasPositionedIndicatorRef.current = true;
      } else {
        gsap.to(indicator, {
          y: targetY,
          height: targetHeight,
          opacity: 1,
          duration: MOTION.base,
          ease: MOTION.easeOut,
        });
      }
    },
    { scope: surfaceRef, dependencies: [activeTab] }
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") requestClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requestClose]);

  const navItems = useMemo(() => {
    const items: Array<{
      id: SettingsTab;
      label: string;
      icon: typeof ShieldCheck;
      badge?: number | string;
      group: "main" | "admin";
    }> = [
      {
        id: "general",
        label: t.settings.tabGeneral,
        icon: ShieldCheck,
        group: "main",
      },
    ];
    if (project) {
      items.push(
        {
          id: "statuses",
          label: t.settings.tabStatuses,
          icon: Kanban,
          badge: statuses.length,
          group: "main",
        },
        {
          id: "types",
          label: t.settings.tabIssueTypes,
          icon: Layers,
          badge: issueTypes.length,
          group: "main",
        },
        {
          id: "integrations",
          label: locale === "vi" ? "Tích hợp" : "Integrations",
          icon: BellRing,
          badge:
            (discordEnabled ? 1 : 0) + (telegramEnabled ? 1 : 0) > 0
              ? (discordEnabled ? 1 : 0) + (telegramEnabled ? 1 : 0)
              : undefined,
          group: "main",
        }
      );
    }
    if (canDeleteProject) {
      items.push({
        id: "danger",
        label: locale === "vi" ? "Vùng nguy hiểm" : "Danger Zone",
        icon: AlertTriangle,
        group: "admin",
      });
    }
    return items;
  }, [
    canDeleteProject,
    discordEnabled,
    issueTypes.length,
    locale,
    project,
    statuses.length,
    t.settings.tabGeneral,
    t.settings.tabIssueTypes,
    t.settings.tabStatuses,
    telegramEnabled,
  ]);

  const currentTabMeta = useMemo(() => {
    switch (activeTab) {
      case "general":
        return {
          title: t.settings.tabGeneral,
          subtitle:
            locale === "vi"
              ? "Quản lý định danh dự án, quy tắc Workflow Guards và tự động hóa bảng."
              : "Manage project identity, workflow guards, and board automations.",
        };
      case "statuses":
        return {
          title: t.settings.tabStatuses,
          subtitle:
            locale === "vi"
              ? "Tùy chỉnh các cột trạng thái, màu sắc, nhóm tiến độ và giới hạn WIP."
              : "Customize workflow status columns, colors, categories, and WIP limits.",
        };
      case "types":
        return {
          title: t.settings.tabIssueTypes,
          subtitle:
            locale === "vi"
              ? "Phân loại đầu việc kèm mã rút gọn và mẫu mô tả Markdown mặc định."
              : "Configure issue types with short codes and default Markdown templates.",
        };
      case "integrations":
        return {
          title: locale === "vi" ? "Tích hợp thông báo" : "Outgoing Integrations",
          subtitle:
            locale === "vi"
              ? "Đẩy sự kiện thời gian thực sang Discord Webhook và Telegram Bot an toàn."
              : "Forward real-time project events securely to Discord and Telegram.",
        };
      case "danger":
        return {
          title: locale === "vi" ? "Vùng nguy hiểm" : "Danger Zone",
          subtitle:
            locale === "vi"
              ? "Các thao tác có tác động vĩnh viễn tới dữ liệu dự án, không thể hoàn tác."
              : "Irreversible actions that permanently affect this project's data.",
        };
    }
  }, [
    activeTab,
    locale,
    t.settings.tabGeneral,
    t.settings.tabIssueTypes,
    t.settings.tabStatuses,
  ]);

  function moveStatus(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= statuses.length) return;
    setStatuses((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function addNewStatus() {
    const id = slugifySchemaId(`STAGE_${statuses.length + 1}`);
    setStatuses((prev) => [
      ...prev.slice(0, Math.max(1, prev.length - 1)),
      { id, label: "In Review", color: "violet", category: "STARTED", wipLimit: 3 },
      ...prev.slice(Math.max(1, prev.length - 1)),
    ]);
  }

  function removeStatus(id: string) {
    const remaining = statuses.filter((s) => s.id !== id);
    if (remaining.length < 2 || !remaining.some((s) => s.category === "COMPLETED")) {
      showToast(
        locale === "vi"
          ? "Dự án phải giữ ít nhất 2 cột và tối thiểu 1 cột nhóm Hoàn thành (COMPLETED)"
          : "Project must keep at least 2 statuses and 1 Completed status",
        "error"
      );
      return;
    }
    setStatuses(remaining);
  }

  function addNewIssueType() {
    const idx = issueTypes.length + 1;
    setIssueTypes((prev) => [
      ...prev,
      {
        id: `CUSTOM_${idx}`,
        label: "Improvement",
        shortLabel: "IMP",
        color: "orange",
      },
    ]);
  }

  function removeIssueType(id: string) {
    if (id === "EPIC") return;
    if (issueTypes.length <= 2) {
      showToast(
        locale === "vi"
          ? "Dự án cần giữ ít nhất 2 loại công việc"
          : "Project must keep at least 2 issue types",
        "error"
      );
      return;
    }
    setIssueTypes((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (isAdmin && wsName.trim() && wsName.trim() !== workspace.name) {
        const wsRes = await fetch("/api/workspaces", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workspaceId: workspace.id, name: wsName.trim() }),
        });
        if (!wsRes.ok) {
          const err = await wsRes.json().catch(() => ({}));
          showToast(err.error ?? "Failed to update workspace", "error");
          return;
        }
      }

      if (canEdit && project) {
        const wipNum = wipInput.trim() ? Number(wipInput.trim()) : null;
        const pRes = await fetch(`/api/projects/${project.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: projName.trim(),
            key: projKey.trim(),
            description: projDesc.trim() || null,
            workflowConfig: {
              ...wfConfig,
              wipLimitInProgress:
                wipNum && Number.isFinite(wipNum) && wipNum >= 1
                  ? Math.round(wipNum)
                  : null,
            },
            customStatuses: statuses,
            customIssueTypes: issueTypes,
            statusMigrations,
            typeMigrations,
            integrationsConfig: {
              discord: {
                enabled: discordEnabled,
                webhookUrl: discordWebhookInput.trim(),
                clearSecret: clearDiscordSecret,
              },
              telegram: {
                enabled: telegramEnabled,
                botToken: telegramTokenInput.trim(),
                chatId: telegramChatId.trim(),
                clearSecret: clearTelegramSecret,
              },
              events: {
                taskCreated: notifyTaskCreated,
                taskStatusChanged: notifyStatusChanged,
                sprintCompleted: notifySprintCompleted,
              },
            },
          }),
        });
        const data = await pRes.json().catch(() => ({}));
        if (pRes.status === 409) {
          if (data.missingStatusMigrations) {
            setMissingStatusMigrations(data.missingStatusMigrations);
            const defaults: Record<string, string> = {};
            for (const m of data.missingStatusMigrations) {
              defaults[m.status] = statuses[0]?.id ?? "TODO";
            }
            setStatusMigrations((prev) => ({ ...defaults, ...prev }));
          }
          if (data.missingTypeMigrations) {
            setMissingTypeMigrations(data.missingTypeMigrations);
            const defaults: Record<string, string> = {};
            for (const m of data.missingTypeMigrations) {
              defaults[m.type] =
                issueTypes.find((x) => x.id !== "EPIC")?.id ?? "TASK";
            }
            setTypeMigrations((prev) => ({ ...defaults, ...prev }));
          }
          showToast(data.error ?? "Please select migration targets", "info");
          return;
        }
        if (!pRes.ok) {
          showToast(data.error ?? "Failed to save project settings", "error");
          return;
        }
      }

      showToast(
        locale === "vi" ? "Đã lưu cài đặt dự án" : "Project settings saved",
        "success"
      );
      await onUpdated();
      requestClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleTestIntegration(channel: "discord" | "telegram") {
    if (!project || testingChannel) return;
    setTestingChannel(channel);
    try {
      const res = await fetch(`/api/projects/${project.id}/integrations/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }
      showToast(
        data.message ??
          (locale === "vi"
            ? "Gửi tin nhắn thử thành công!"
            : "Test message sent successfully!"),
        "success"
      );
    } finally {
      setTestingChannel(null);
    }
  }

  async function handleDeleteProject() {
    if (!project || !isAdmin) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Failed to delete project", "error");
        return;
      }
      showToast(
        locale === "vi"
          ? `Đã xóa dự án ${project.name}`
          : `Deleted project ${project.name}`,
        "success"
      );
      await onUpdated(project.id);
      requestClose();
    } finally {
      setSaving(false);
    }
  }

  const mainNavItems = navItems.filter((item) => item.group === "main");
  const adminNavItems = navItems.filter((item) => item.group === "admin");

  return (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-settings-title"
      onClick={requestClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-3 sm:p-5 overscroll-contain"
    >
      <div
        ref={surfaceRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[min(86vh,720px)] flex flex-col md:flex-row overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl will-change-transform"
      >
        {/* Cột trái: Thanh điều hướng dọc kiểu Linear / Notion (ẩn trên mobile nhỏ, đổi thành tab ngang bên phải) */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#0d0d10]">
          {/* Thẻ ngữ cảnh Dự án & Workspace */}
          <div className="p-4 border-b border-slate-200/70 dark:border-white/[0.06]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/25 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <FolderKanban className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {project && (
                    <span className="font-mono text-micro font-semibold px-1.5 py-0.5 rounded bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 shrink-0">
                      {projKey || project.key}
                    </span>
                  )}
                  <h3
                    id="project-settings-title"
                    className="text-control font-semibold text-slate-900 dark:text-zinc-50 truncate"
                  >
                    {projName || project?.name || t.settings.title}
                  </h3>
                </div>
                <p className="text-micro text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                  {wsName || workspace.name}
                </p>
              </div>
            </div>
          </div>

          {/* Danh sách mục điều hướng có thanh chỉ báo trượt GSAP */}
          <nav
            ref={navRef}
            aria-label={t.settings.title}
            className="relative flex-1 overflow-y-auto p-3 space-y-5"
          >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-0 w-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400 opacity-0 will-change-transform"
            />

            <div className="space-y-0.5">
              <div className="px-2.5 pb-1.5 text-micro font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                {locale === "vi" ? "Cài đặt dự án" : "Project Settings"}
              </div>
              {mainNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-settings-tab={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 pl-3 pr-2.5 py-2 rounded-lg text-control font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-indigo-50/90 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 font-semibold"
                        : "text-slate-600 dark:text-zinc-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-zinc-100"
                    )}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={cn(
                          "font-mono text-micro px-1.5 py-0.5 rounded-md tabular-nums shrink-0",
                          active
                            ? "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200"
                            : "bg-slate-200/70 dark:bg-white/[0.07] text-slate-600 dark:text-zinc-400"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {adminNavItems.length > 0 && (
              <div className="space-y-0.5 pt-3 border-t border-slate-200/70 dark:border-white/[0.06]">
                <div className="px-2.5 pb-1.5 text-micro font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  {locale === "vi" ? "Quản trị" : "Administration"}
                </div>
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-settings-tab={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={cn(
                        "w-full flex items-center gap-2 pl-3 pr-2.5 py-2 rounded-lg text-control font-medium transition-colors cursor-pointer",
                        active
                          ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold"
                          : "text-rose-600/80 dark:text-rose-400/80 hover:bg-rose-50/70 dark:hover:bg-rose-500/10"
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </nav>

          {/* Chân sidebar hiển thị vai trò quyền hạn */}
          <div className="px-4 py-3 border-t border-slate-200/70 dark:border-white/[0.06] text-micro text-slate-500 dark:text-zinc-500 flex items-center gap-1.5">
            <Settings className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {canEdit
                ? locale === "vi"
                  ? "Quyền quản trị dự án"
                  : "Project admin access"
                : locale === "vi"
                ? "Chế độ chỉ xem"
                : "Read-only access"}
            </span>
          </div>
        </aside>

        {/* Cột phải: Nội dung Setting Cards + Header/Footer cố định */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Header cố định */}
          <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
            <div className="min-w-0">
              <h4 className="text-base font-semibold tracking-[-0.015em] text-slate-900 dark:text-zinc-50 truncate">
                {currentTabMeta.title}
              </h4>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {currentTabMeta.subtitle}
              </p>
            </div>
            <button
              type="button"
              aria-label={t.common.close}
              onClick={requestClose}
              className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Thanh tab ngang thu gọn cho màn hình nhỏ (< md) */}
          <div className="flex md:hidden items-center gap-1 overflow-x-auto px-4 py-2 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0d0d10] shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors",
                    active
                      ? item.id === "danger"
                        ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "text-slate-500 dark:text-zinc-400"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Biểu mẫu cuộn độc lập */}
          <form
            id="project-settings-form"
            onSubmit={handleSave}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6"
          >
            <div ref={panelRef} className="space-y-4">
              {!canEdit && (
                <div className="rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  {t.settings.readOnlyManagerNotice}
                </div>
              )}

              {/* Hộp chọn đích di chuyển công việc khi xóa Status / Issue Type */}
              {(missingStatusMigrations.length > 0 ||
                missingTypeMigrations.length > 0) && (
                <div className="rounded-xl border border-amber-400 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4 space-y-3">
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    {t.settings.migrationTitle}
                  </div>
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    {t.settings.migrationDesc}
                  </p>
                  {missingStatusMigrations.map((m) => (
                    <div
                      key={m.status}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono">
                        {m.status} ({m.count} tasks) →
                      </span>
                      <CustomSelect
                        ariaLabel={`Migrate status ${m.status}`}
                        value={statusMigrations[m.status] ?? statuses[0]?.id ?? "TODO"}
                        onChange={(v) =>
                          setStatusMigrations((prev) => ({ ...prev, [m.status]: v }))
                        }
                        searchable={false}
                        size="xs"
                        className="w-44 bg-white dark:bg-[#111114]"
                        options={statuses.map((s) => ({
                          value: s.id,
                          label: s.label,
                          dotClass: SCHEMA_COLOR_META[s.color].dot,
                        }))}
                      />
                    </div>
                  ))}
                  {missingTypeMigrations.map((m) => (
                    <div
                      key={m.type}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono">
                        {m.type} ({m.count} tasks) →
                      </span>
                      <CustomSelect
                        ariaLabel={`Migrate type ${m.type}`}
                        value={typeMigrations[m.type] ?? issueTypes[0]?.id ?? "TASK"}
                        onChange={(v) =>
                          setTypeMigrations((prev) => ({ ...prev, [m.type]: v }))
                        }
                        searchable={false}
                        size="xs"
                        className="w-44 bg-white dark:bg-[#111114]"
                        options={issueTypes.map((it) => ({
                          value: it.id,
                          label: it.label,
                          badge: it.shortLabel,
                        }))}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* MỤC 1: Chung & Quy trình (chia thành 3 Setting Cards rõ nhóm) */}
              {activeTab === "general" && (
                <>
                  {/* Card 1: Định danh Không gian làm việc & Dự án */}
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      {locale === "vi"
                        ? "Định danh Không gian & Dự án"
                        : "Workspace & Project Identity"}
                    </div>

                    <div>
                      <label
                        htmlFor="settings-ws-name"
                        className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                      >
                        {t.settings.workspaceName}
                      </label>
                      <input
                        id="settings-ws-name"
                        disabled={!isAdmin}
                        value={wsName}
                        onChange={(e) => setWsName(e.target.value)}
                        className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-control focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 disabled:opacity-60"
                      />
                    </div>

                    {project && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label
                              htmlFor="settings-proj-name"
                              className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                            >
                              {t.settings.projectName}
                            </label>
                            <input
                              id="settings-proj-name"
                              required
                              disabled={!canEdit}
                              value={projName}
                              onChange={(e) => setProjName(e.target.value)}
                              className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-control focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 disabled:opacity-60"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="settings-proj-key"
                              className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                            >
                              {t.settings.projectKey}
                            </label>
                            <input
                              id="settings-proj-key"
                              required
                              maxLength={5}
                              disabled={!canEdit}
                              value={projKey}
                              onChange={(e) => setProjKey(e.target.value)}
                              className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-control font-mono uppercase focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 disabled:opacity-60"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="settings-proj-desc"
                            className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                          >
                            {t.settings.projectDesc}
                          </label>
                          <textarea
                            id="settings-proj-desc"
                            rows={2}
                            disabled={!canEdit}
                            value={projDesc}
                            onChange={(e) => setProjDesc(e.target.value)}
                            className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 disabled:opacity-60 resize-none"
                          />
                        </div>
                      </>
                    )}
                  </section>

                  {project && (
                    <>
                      {/* Card 2: Ràng buộc quy trình (Workflow Guards) */}
                      <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                            <ShieldCheck
                              className="w-3.5 h-3.5 text-indigo-500"
                              aria-hidden="true"
                            />
                            <span>{t.settings.workflowGuards}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <label
                              htmlFor="settings-wip-limit"
                              className="text-micro font-medium text-slate-500 dark:text-zinc-400"
                            >
                              {locale === "vi" ? "Giới hạn WIP mặc định" : "Default WIP"}
                            </label>
                            <input
                              id="settings-wip-limit"
                              type="number"
                              min={1}
                              max={50}
                              disabled={!canEdit}
                              value={wipInput}
                              onChange={(e) => setWipInput(e.target.value)}
                              placeholder="∞"
                              className="w-16 text-center rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2 py-1 text-xs font-mono tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                          <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <div className="text-control font-medium text-slate-800 dark:text-zinc-100">
                                {locale === "vi"
                                  ? "Chặn hoàn thành khi đang bị chặn (Blocker)"
                                  : "Block completion while open blockers exist"}
                              </div>
                              <p className="text-micro text-slate-500 dark:text-zinc-400 mt-0.5">
                                {locale === "vi"
                                  ? "Ngăn kéo thẻ sang cột Hoàn thành nếu công việc phụ thuộc chưa xong."
                                  : "Prevent moving to Done until all blocking tasks are completed."}
                              </p>
                            </div>
                            <ToggleSwitch
                              disabled={!canEdit}
                              checked={wfConfig.blockDoneIfBlocked}
                              onChange={(next) =>
                                setWfConfig((p) => ({ ...p, blockDoneIfBlocked: next }))
                              }
                              ariaLabel={
                                locale === "vi"
                                  ? "Chặn hoàn thành khi đang bị chặn"
                                  : "Block completion while open blockers exist"
                              }
                            />
                          </div>

                          <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <div className="text-control font-medium text-slate-800 dark:text-zinc-100">
                                {locale === "vi"
                                  ? "Chặn hoàn thành khi còn việc con (Subtask)"
                                  : "Block completion while subtasks remain open"}
                              </div>
                              <p className="text-micro text-slate-500 dark:text-zinc-400 mt-0.5">
                                {locale === "vi"
                                  ? "Yêu cầu đánh dấu xong 100% danh sách việc con trước khi đóng công việc."
                                  : "Require every subtask checklist item to be checked off first."}
                              </p>
                            </div>
                            <ToggleSwitch
                              disabled={!canEdit}
                              checked={wfConfig.blockDoneIfOpenSubtasks}
                              onChange={(next) =>
                                setWfConfig((p) => ({
                                  ...p,
                                  blockDoneIfOpenSubtasks: next,
                                }))
                              }
                              ariaLabel={
                                locale === "vi"
                                  ? "Chặn hoàn thành khi còn việc con"
                                  : "Block completion while subtasks remain open"
                              }
                            />
                          </div>
                        </div>
                      </section>

                      {/* Card 3: Tự động hóa bảng (Automations) */}
                      <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                          <Zap
                            className="w-3.5 h-3.5 text-amber-500"
                            aria-hidden="true"
                          />
                          <span>{locale === "vi" ? "Tự động hóa" : "Automations"}</span>
                        </div>

                        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                          <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <div className="text-control font-medium text-slate-800 dark:text-zinc-100">
                                {locale === "vi"
                                  ? "Tự đóng công việc khi xong 100% việc con"
                                  : "Auto-complete task when all subtasks finish"}
                              </div>
                              <p className="text-micro text-slate-500 dark:text-zinc-400 mt-0.5">
                                {locale === "vi"
                                  ? "Tự động chuyển công việc cha sang cột Hoàn thành ngay khi việc con cuối cùng được tick."
                                  : "Automatically move parent task to Completed once the final subtask is checked."}
                              </p>
                            </div>
                            <ToggleSwitch
                              disabled={!canEdit}
                              checked={wfConfig.autoDoneOnAllSubtasks}
                              onChange={(next) =>
                                setWfConfig((p) => ({
                                  ...p,
                                  autoDoneOnAllSubtasks: next,
                                }))
                              }
                              ariaLabel="Auto-complete task on all subtasks"
                            />
                          </div>

                          <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <div className="text-control font-medium text-slate-800 dark:text-zinc-100">
                                {locale === "vi"
                                  ? "Tự chuyển sang Đang làm khi gán người phụ trách"
                                  : "Auto-move to In Progress when assigned"}
                              </div>
                              <p className="text-micro text-slate-500 dark:text-zinc-400 mt-0.5">
                                {locale === "vi"
                                  ? "Giảm thao tác thủ công cho thẻ đang ở trạng thái Cần làm (To Do)."
                                  : "Automatically transition To Do items to active work on assignment."}
                              </p>
                            </div>
                            <ToggleSwitch
                              disabled={!canEdit}
                              checked={wfConfig.autoInProgressOnAssign}
                              onChange={(next) =>
                                setWfConfig((p) => ({
                                  ...p,
                                  autoInProgressOnAssign: next,
                                }))
                              }
                              ariaLabel="Auto-move to In Progress on assign"
                            />
                          </div>

                          <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <div className="text-control font-medium text-slate-800 dark:text-zinc-100">
                                {locale === "vi"
                                  ? "Tự báo cho người phụ trách khi gỡ chặn"
                                  : "Auto-notify assignee when unblocked"}
                              </div>
                              <p className="text-micro text-slate-500 dark:text-zinc-400 mt-0.5">
                                {locale === "vi"
                                  ? "Gửi thông báo ngay khi công việc chặn hoàn thành để tiếp tục xử lý."
                                  : "Send an instant notification as soon as a blocking issue completes."}
                              </p>
                            </div>
                            <ToggleSwitch
                              disabled={!canEdit}
                              checked={wfConfig.notifyOnUnblock}
                              onChange={(next) =>
                                setWfConfig((p) => ({ ...p, notifyOnUnblock: next }))
                              }
                              ariaLabel="Auto-notify on unblock"
                            />
                          </div>
                        </div>
                      </section>
                    </>
                  )}
                </>
              )}

              {/* MỤC 2: Trạng thái tùy biến + 3 Workflow Presets */}
              {activeTab === "statuses" && (
                <div className="space-y-4">
                  {canEdit && (
                    <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-2.5">
                      <div className="text-micro font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Sparkles
                          className="w-3.5 h-3.5 text-indigo-500"
                          aria-hidden="true"
                        />
                        {t.settings.presetsLabel}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {WORKFLOW_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setStatuses(preset.statuses.map((s) => ({ ...s })));
                              setMissingStatusMigrations([]);
                            }}
                            className="p-3 rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#18181b] hover:border-indigo-400 dark:hover:border-indigo-500/60 text-left transition cursor-pointer tactile-press"
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                              {locale === "vi" ? preset.nameVi : preset.nameEn}
                            </div>
                            <div className="text-micro text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {locale === "vi" ? preset.descVi : preset.descEn}
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  <section className="space-y-2">
                    {statuses.map((st, idx) => (
                      <div
                        key={`${st.id}-${idx}`}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02]"
                      >
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={st.label}
                          onChange={(e) =>
                            setStatuses((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          className="flex-1 min-w-[130px] rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-medium"
                        />
                        <CustomSelect
                          ariaLabel="Status color"
                          disabled={!canEdit}
                          value={st.color}
                          onChange={(v) =>
                            setStatuses((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, color: v as SchemaColorKey }
                                  : item
                              )
                            )
                          }
                          options={COLOR_OPTIONS}
                          searchable={false}
                          size="xs"
                          className="w-24 bg-white dark:bg-[#18181b]"
                        />
                        <CustomSelect
                          ariaLabel="Status category"
                          disabled={!canEdit}
                          value={st.category}
                          onChange={(v) =>
                            setStatuses((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, category: v as StatusCategory }
                                  : item
                              )
                            )
                          }
                          options={CATEGORY_OPTIONS}
                          searchable={false}
                          size="xs"
                          className="w-36 bg-white dark:bg-[#18181b]"
                        />
                        <input
                          type="number"
                          min={1}
                          max={50}
                          disabled={!canEdit}
                          value={st.wipLimit ?? ""}
                          placeholder="WIP"
                          title="WIP Limit"
                          onChange={(e) => {
                            const num = e.target.value
                              ? Number(e.target.value)
                              : null;
                            setStatuses((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, wipLimit: num } : item
                              )
                            );
                          }}
                          className="w-14 text-center font-mono tabular-nums rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-1.5 py-1.5 text-xs"
                        />
                        {canEdit && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label="Move up"
                              onClick={() => moveStatus(idx, -1)}
                              disabled={idx === 0}
                              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move down"
                              onClick={() => moveStatus(idx, 1)}
                              disabled={idx === statuses.length - 1}
                              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Remove status"
                              onClick={() => removeStatus(st.id)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </section>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={addNewStatus}
                      className="px-3.5 py-2 rounded-lg border border-dashed border-indigo-400/70 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer tactile-press"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.settings.addStatus}
                    </button>
                  )}
                </div>
              )}

              {/* MỤC 3: Loại đầu việc tùy biến */}
              {activeTab === "types" && (
                <div className="space-y-3">
                  {issueTypes.map((it, idx) => (
                    <div
                      key={`${it.id}-${idx}`}
                      className="p-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] space-y-2.5"
                    >
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={it.label}
                          onChange={(e) =>
                            setIssueTypes((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          className="flex-1 min-w-[130px] rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-medium"
                        />
                        <input
                          type="text"
                          maxLength={5}
                          disabled={!canEdit}
                          value={it.shortLabel}
                          onChange={(e) =>
                            setIssueTypes((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      shortLabel: e.target.value.toUpperCase(),
                                    }
                                  : item
                              )
                            )
                          }
                          className="w-20 text-center font-mono uppercase rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2 py-1.5 text-xs"
                        />
                        <CustomSelect
                          ariaLabel="Issue type color"
                          disabled={!canEdit}
                          value={it.color}
                          onChange={(v) =>
                            setIssueTypes((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, color: v as SchemaColorKey }
                                  : item
                              )
                            )
                          }
                          options={COLOR_OPTIONS}
                          searchable={false}
                          size="xs"
                          className="w-28 bg-white dark:bg-[#18181b]"
                        />
                        {canEdit && !it.isSystemEpic && (
                          <button
                            type="button"
                            aria-label="Remove issue type"
                            onClick={() => removeIssueType(it.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        value={it.template ?? ""}
                        onChange={(e) =>
                          setIssueTypes((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, template: e.target.value } : item
                            )
                          )
                        }
                        placeholder={
                          locale === "vi"
                            ? "Mẫu Markdown mặc định cho loại công việc này (tùy chọn)…"
                            : "Custom default Markdown template for this issue type (optional)…"
                        }
                        className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs resize-none"
                      />
                    </div>
                  ))}

                  {canEdit && (
                    <button
                      type="button"
                      onClick={addNewIssueType}
                      className="px-3.5 py-2 rounded-lg border border-dashed border-indigo-400/70 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer tactile-press"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.settings.addIssueType}
                    </button>
                  )}
                </div>
              )}

              {/* MỤC 4: Tích hợp Discord Webhook & Telegram Bot */}
              {activeTab === "integrations" && project && (
                <div className="space-y-4">
                  {/* Card Discord Webhook */}
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          Discord Webhook
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                          {initialInt?.discord.configured && !clearDiscordSecret
                            ? `${locale === "vi" ? "Đã lưu:" : "Configured:"} ${initialInt.discord.maskedUrl}`
                            : locale === "vi"
                            ? "Chưa cấu hình Webhook URL"
                            : "Webhook URL not configured"}
                        </div>
                      </div>
                      <ToggleSwitch
                        disabled={!canEdit}
                        checked={discordEnabled}
                        onChange={setDiscordEnabled}
                        ariaLabel={locale === "vi" ? "Bật Discord" : "Enable Discord"}
                      />
                    </div>

                    <input
                      type="password"
                      disabled={!canEdit}
                      value={discordWebhookInput}
                      onChange={(e) => {
                        setDiscordWebhookInput(e.target.value);
                        setClearDiscordSecret(false);
                      }}
                      placeholder={
                        initialInt?.discord.configured
                          ? locale === "vi"
                            ? "Để trống để giữ nguyên Webhook URL hiện tại, hoặc dán URL mới…"
                            : "Leave blank to keep existing Webhook URL, or paste new URL…"
                          : "https://discord.com/api/webhooks/..."
                      }
                      className="w-full text-xs px-3 py-2 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    />

                    {canEdit && initialInt?.discord.configured && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={testingChannel !== null}
                          onClick={() => void handleTestIntegration("discord")}
                          className="px-3 py-1.5 rounded-lg btn-ai-subtle text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 tactile-press"
                        >
                          {testingChannel === "discord" ? (
                            <Loader2
                              className="w-3.5 h-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {locale === "vi" ? "Gửi tin nhắn thử" : "Send Test Message"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setClearDiscordSecret(true);
                            setDiscordEnabled(false);
                            setDiscordWebhookInput("");
                          }}
                          className="text-xs text-rose-500 hover:underline cursor-pointer"
                        >
                          {locale === "vi" ? "Xóa URL đã lưu" : "Clear saved URL"}
                        </button>
                      </div>
                    )}
                  </section>

                  {/* Card Telegram Bot */}
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          Telegram Bot
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                          {initialInt?.telegram.configured && !clearTelegramSecret
                            ? `${locale === "vi" ? "Đã lưu Token:" : "Token saved:"} ${initialInt.telegram.maskedToken}`
                            : locale === "vi"
                            ? "Tạo bot qua @BotFather và nhập Chat ID nhóm"
                            : "Create a bot via @BotFather and enter group Chat ID"}
                        </div>
                      </div>
                      <ToggleSwitch
                        disabled={!canEdit}
                        checked={telegramEnabled}
                        onChange={setTelegramEnabled}
                        ariaLabel={locale === "vi" ? "Bật Telegram" : "Enable Telegram"}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="password"
                        disabled={!canEdit}
                        value={telegramTokenInput}
                        onChange={(e) => {
                          setTelegramTokenInput(e.target.value);
                          setClearTelegramSecret(false);
                        }}
                        placeholder={
                          initialInt?.telegram.configured
                            ? locale === "vi"
                              ? "Để trống để giữ nguyên Bot Token…"
                              : "Leave blank to keep Bot Token…"
                            : "Bot Token (123456789:AAH...)"
                        }
                        className="w-full text-xs px-3 py-2 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      />
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={telegramChatId}
                        onChange={(e) => {
                          setTelegramChatId(e.target.value);
                          setClearTelegramSecret(false);
                        }}
                        placeholder="Chat ID (vd: -1001234567890)"
                        className="w-full text-xs font-mono px-3 py-2 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      />
                    </div>

                    {canEdit && initialInt?.telegram.configured && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={testingChannel !== null}
                          onClick={() => void handleTestIntegration("telegram")}
                          className="px-3 py-1.5 rounded-lg btn-ai-subtle text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 tactile-press"
                        >
                          {testingChannel === "telegram" ? (
                            <Loader2
                              className="w-3.5 h-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {locale === "vi" ? "Gửi tin nhắn thử" : "Send Test Message"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setClearTelegramSecret(true);
                            setTelegramEnabled(false);
                            setTelegramTokenInput("");
                            setTelegramChatId("");
                          }}
                          className="text-xs text-rose-500 hover:underline cursor-pointer"
                        >
                          {locale === "vi" ? "Xóa Token đã lưu" : "Clear saved Token"}
                        </button>
                      </div>
                    )}
                  </section>

                  {/* Card chọn sự kiện kích hoạt */}
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      {locale === "vi" ? "Sự kiện kích hoạt thông báo" : "Trigger Events"}
                    </div>

                    <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                      <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                        <span className="text-control text-slate-700 dark:text-zinc-200">
                          {locale === "vi"
                            ? "Khi tạo công việc mới"
                            : "When a new task is created"}
                        </span>
                        <ToggleSwitch
                          size="sm"
                          disabled={!canEdit}
                          checked={notifyTaskCreated}
                          onChange={setNotifyTaskCreated}
                          ariaLabel="Notify on task created"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                        <span className="text-control text-slate-700 dark:text-zinc-200">
                          {locale === "vi"
                            ? "Khi thay đổi trạng thái công việc (Modal & Kanban)"
                            : "When task status changes (Modal & Kanban)"}
                        </span>
                        <ToggleSwitch
                          size="sm"
                          disabled={!canEdit}
                          checked={notifyStatusChanged}
                          onChange={setNotifyStatusChanged}
                          ariaLabel="Notify on task status changed"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                        <span className="text-control text-slate-700 dark:text-zinc-200">
                          {locale === "vi"
                            ? "Khi hoàn thành Sprint"
                            : "When a Sprint is completed"}
                        </span>
                        <ToggleSwitch
                          size="sm"
                          disabled={!canEdit}
                          checked={notifySprintCompleted}
                          onChange={setNotifySprintCompleted}
                          ariaLabel="Notify on sprint completed"
                        />
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* MỤC 5: Vùng nguy hiểm (Danger Zone — tách riêng cho Admin) */}
              {activeTab === "danger" && canDeleteProject && project && (
                <section className="rounded-xl border border-rose-300/80 dark:border-rose-500/35 bg-rose-50/60 dark:bg-rose-500/[0.06] p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h5 className="text-sm font-semibold text-rose-800 dark:text-rose-200">
                        {locale === "vi"
                          ? `Xóa vĩnh viễn dự án "${project.name}"`
                          : `Permanently delete project "${project.name}"`}
                      </h5>
                      <p className="text-xs text-rose-700/85 dark:text-rose-300/80 leading-relaxed">
                        {locale === "vi"
                          ? "Thao tác này sẽ xóa toàn bộ công việc, Sprint, bình luận, tệp đính kèm và cấu hình quy trình thuộc dự án này. Hành động không thể khôi phục."
                          : "This will permanently delete all tasks, sprints, comments, attachments, and workflow configurations in this project. This cannot be undone."}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-rose-200/80 dark:border-rose-500/20 flex items-center justify-end gap-2">
                    {confirmDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#18181b] text-xs font-medium text-slate-600 dark:text-zinc-300 cursor-pointer"
                        >
                          {t.common.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleDeleteProject}
                          className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 tactile-press"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.common.confirm}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="px-3.5 py-2 rounded-lg border border-rose-400/70 dark:border-rose-500/50 bg-white dark:bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer tactile-press"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {locale === "vi" ? "Xóa dự án này" : "Delete this project"}
                      </button>
                    )}
                  </div>
                </section>
              )}
            </div>
          </form>

          {/* Footer cố định */}
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#0d0d10]/80 shrink-0">
            <span className="text-micro text-slate-400 dark:text-zinc-500 hidden sm:inline">
              {locale === "vi"
                ? "Nhấn Esc để đóng nhanh"
                : "Press Esc to close"}
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={requestClose}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer tactile-press"
              >
                {t.common.close}
              </button>
              {activeTab !== "danger" && (isAdmin || canEdit) && (
                <button
                  type="submit"
                  form="project-settings-form"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg btn-primary disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer tactile-press"
                >
                  {saving && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  <span>{saving ? t.common.saving : t.common.save}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
