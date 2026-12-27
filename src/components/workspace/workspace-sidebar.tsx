"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Bookmark,
  FolderKanban,
  Globe2,
  HelpCircle,
  LogOut,
  Moon,
  PanelLeftClose,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ProjectItem, SavedViewItem, WorkspaceItem } from "@/types/app";
import { cn } from "@/lib/utils";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";

interface WorkspaceSidebarProps {
  mobileMenuOpen: boolean;
  onCloseMobile: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  workspaces: WorkspaceItem[];
  currentWorkspace: WorkspaceItem | undefined;
  currentProject: ProjectItem | undefined;
  currentUser: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  canEdit: boolean;
  onSelectWorkspace: (workspaceId: string) => void;
  onSelectProject: (projectId: string) => void;
  onCreateWorkspace: (name: string) => Promise<boolean>;
  onCreateProject: (name: string, key: string) => Promise<boolean>;
  onOpenCommandPalette: () => void;
  onOpenMembers: () => void;
  onOpenProfile: () => void;
  onToggleTheme: () => void;
  savedViews?: SavedViewItem[];
  onApplySavedView?: (view: SavedViewItem) => void;
  onDeleteSavedView?: (viewId: string) => void;
}

// Thanh điều hướng Sidebar bên trái chuẩn Compact Pro (hỗ trợ thu gọn 0px trên Desktop & Drawer trên Mobile)
export function WorkspaceSidebar({
  mobileMenuOpen,
  onCloseMobile,
  collapsed = false,
  onToggleCollapse,
  workspaces,
  currentWorkspace,
  currentProject,
  currentUser,
  canEdit,
  onSelectWorkspace,
  onSelectProject,
  onCreateWorkspace,
  onCreateProject,
  onOpenCommandPalette,
  onOpenMembers,
  onOpenProfile,
  onToggleTheme,
  savedViews = [],
  onApplySavedView,
  onDeleteSavedView,
}: WorkspaceSidebarProps) {
  const { t, locale, getRoleLabel } = useI18n();
  const [newWorkspaceOpen, setNewWorkspaceOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectKey, setNewProjectKey] = useState("");

  async function handleSubmitWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    const ok = await onCreateWorkspace(newWorkspaceName.trim());
    if (ok) {
      setNewWorkspaceName("");
      setNewWorkspaceOpen(false);
    }
  }

  async function handleSubmitProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjectName.trim() || !newProjectKey.trim()) return;
    const ok = await onCreateProject(newProjectName.trim(), newProjectKey.trim());
    if (ok) {
      setNewProjectName("");
      setNewProjectKey("");
      setNewProjectOpen(false);
    }
  }

  const projectCountSuffix = locale === "vi" ? "dự án" : "projects";
  const manageLabel = locale === "vi" ? "Quản lý" : "Manage";

  return (
    <>
      {/* Lớp phủ tối khi mở menu trên thiết bị di động */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden modal-backdrop"
        />
      )}

      <aside
        aria-label={t.nav.workspace}
        aria-hidden={collapsed ? true : undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-60 bg-white dark:bg-[#111114] border-slate-200/80 dark:border-white/[0.08] flex flex-col overscroll-contain transition-[transform,width,opacity] duration-200 ease-out lg:static lg:translate-x-0 shrink-0",
          mobileMenuOpen ? "translate-x-0 border-r" : "-translate-x-full",
          collapsed
            ? "lg:w-0 lg:border-r-0 lg:overflow-hidden lg:opacity-0 lg:pointer-events-none"
            : "lg:w-60 lg:border-r lg:opacity-100"
        )}
      >
        {/* Khung cố định bề rộng w-60 bên trong giúp nội dung không bị vỡ chữ khi chạy hiệu ứng thu gọn */}
        <div className="w-60 h-full flex flex-col shrink-0">
          {/* Header thương hiệu gọn 48px đồng bộ với Topbar */}
          <div className="flex items-center justify-between px-3 h-12 border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-indigo-600 text-white shadow-xs flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="font-semibold text-[13px] tracking-[-0.02em] text-slate-900 dark:text-zinc-50 truncate"
                  translate="no"
                >
                  LineFlow
                </span>
                <span className="font-mono text-[9px] font-semibold px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                  AI
                </span>
              </div>
            </div>

            <div className="flex items-center gap-0.5">
              {/* Nút thu gọn Sidebar trên Desktop (Ctrl+B) */}
              {onToggleCollapse && (
                <button
                  type="button"
                  aria-label={t.common.collapseSidebar}
                  title={t.common.collapseSidebar}
                  onClick={onToggleCollapse}
                  className="hidden lg:inline-flex p-1.5 rounded-md text-slate-400 dark:text-zinc-500 hover:text-slate-800 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
                >
                  <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              {/* Nút đóng Drawer trên Mobile */}
              <button
                type="button"
                aria-label={t.common.closeNavigation}
                onClick={onCloseMobile}
                className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-2.5 space-y-4 flex-1 overflow-y-auto">
            {/* Chọn Workspace */}
            <div>
              <div className="flex items-center justify-between px-1.5 mb-1">
                <label
                  htmlFor="workspace-select"
                  className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500"
                >
                  {t.nav.workspace}
                  {currentWorkspace?.currentUserRole
                    ? ` · ${getRoleLabel(currentWorkspace.currentUserRole)}`
                    : ""}
                </label>
                <button
                  type="button"
                  aria-label={t.nav.newWorkspace}
                  onClick={() => setNewWorkspaceOpen(!newWorkspaceOpen)}
                  title={t.nav.newWorkspace}
                  className="p-0.5 rounded text-slate-500 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              {newWorkspaceOpen && (
                <form
                  onSubmit={handleSubmitWorkspace}
                  className="mb-2 p-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/70 space-y-1.5 modal-surface"
                >
                  <input
                    required
                    aria-label={t.nav.newWorkspace}
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                    placeholder={t.nav.workspaceNamePlaceholder}
                    className="w-full text-xs px-2 py-1 rounded bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                  <button
                    type="submit"
                    className="w-full py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                  >
                    {t.common.create}
                  </button>
                </form>
              )}
              <CustomSelect
                id="workspace-select"
                ariaLabel={t.nav.workspace}
                value={currentWorkspace?.id ?? ""}
                onChange={onSelectWorkspace}
                options={workspaces.map((ws) => ({
                  value: ws.id,
                  label: ws.name,
                  badge: `${ws.projects.length} ${projectCountSuffix}`,
                  avatarFallback: ws.name.slice(0, 1).toUpperCase(),
                }))}
                searchable={workspaces.length > 5}
                size="xs"
                className="w-full font-medium"
              />
            </div>

            {/* Nút Command Palette */}
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/60 text-xs text-slate-500 dark:text-zinc-400 hover:border-indigo-500/50 hover:text-slate-800 dark:hover:text-zinc-200 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                {t.nav.quickFind}
              </span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                Ctrl&nbsp;K
              </kbd>
            </button>

            {/* Danh sách Dự án */}
            <div>
              <div className="flex items-center justify-between px-1.5 mb-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
                  {t.nav.projects}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={t.nav.newProject}
                    onClick={() => setNewProjectOpen(!newProjectOpen)}
                    className="p-0.5 rounded text-slate-500 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-zinc-800 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
                    title={t.nav.newProject}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {newProjectOpen && (
                <form
                  onSubmit={handleSubmitProject}
                  className="mb-2 p-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/70 space-y-1.5 modal-surface"
                >
                  <input
                    required
                    aria-label={t.nav.newProject}
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder={t.nav.projectNamePlaceholder}
                    className="w-full text-xs px-2 py-1 rounded bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                  <input
                    required
                    aria-label={t.settings.projectKey}
                    maxLength={5}
                    value={newProjectKey}
                    onChange={(e) => setNewProjectKey(e.target.value)}
                    placeholder={t.nav.projectKeyPlaceholder}
                    className="w-full text-xs px-2 py-1 rounded bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 uppercase font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                  <button
                    type="submit"
                    className="w-full py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
                  >
                    {t.common.create}
                  </button>
                </form>
              )}

              <div className="space-y-0.5">
                {currentWorkspace?.projects.map((p) => {
                  const isActive = currentProject?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => {
                        onSelectProject(p.id);
                        onCloseMobile();
                      }}
                      className={cn(
                        "relative w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[12.5px] font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
                        isActive
                          ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                          : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-zinc-100"
                      )}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r bg-indigo-600 dark:bg-indigo-400"
                        />
                      )}
                      <FolderKanban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="font-mono text-[10px] opacity-75">{p.key}</span>
                      <span className="truncate">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chế độ xem đã lưu (Saved Views) */}
            {savedViews.length > 0 && onApplySavedView && (
              <div>
                <div className="flex items-center justify-between px-1.5 mb-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
                    <Bookmark className="w-3 h-3" aria-hidden="true" />
                    <span>{t.nav.savedViews}</span>
                  </div>
                </div>
                <div className="space-y-0.5">
                  {savedViews.map((view) => {
                    const canRemove =
                      view.creatorId === currentUser.id ||
                      currentWorkspace?.currentUserRole === "OWNER" ||
                      currentWorkspace?.currentUserRole === "ADMIN";
                    return (
                      <div
                        key={view.id}
                        className="group flex items-center justify-between gap-1 rounded-md hover:bg-slate-100 dark:hover:bg-white/[0.05] pr-1"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onApplySavedView(view);
                            onCloseMobile();
                          }}
                          className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1 text-left text-xs text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                        >
                          <Bookmark
                            className="w-3 h-3 shrink-0 text-indigo-500 dark:text-indigo-400"
                            aria-hidden="true"
                          />
                          <span className="truncate">{view.name}</span>
                          {view.isShared && (
                            <Globe2
                              className="w-3 h-3 shrink-0 text-slate-400 dark:text-zinc-500"
                              aria-label={t.nav.sharedView}
                            />
                          )}
                        </button>
                        {canRemove && onDeleteSavedView && (
                          <button
                            type="button"
                            aria-label={`${t.nav.deleteView} ${view.name}`}
                            onClick={() => onDeleteSavedView(view.id)}
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-opacity cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Thành viên Workspace */}
            <div>
              <div className="flex items-center justify-between px-1.5 mb-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
                  <Users className="w-3 h-3" aria-hidden="true" />
                  <span>{t.nav.membersAndRoles}</span>
                  <span className="tabular-nums">({currentWorkspace?.members.length ?? 0})</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenMembers}
                  className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded cursor-pointer"
                >
                  {manageLabel}
                </button>
              </div>
              <div className="space-y-1 px-1.5">
                {currentWorkspace?.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400"
                  >
                    <span className="truncate text-slate-700 dark:text-zinc-300">
                      {m.user.name}
                    </span>
                    <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 shrink-0">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Chân Sidebar: Hồ sơ, Chuyển Light/Dark & Đăng xuất */}
          <div className="px-2.5 py-2 border-t border-slate-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenProfile}
              title={t.profile.title}
              className="min-w-0 text-left hover:opacity-80 transition cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-900 dark:text-zinc-100 truncate">
                {currentUser.name ?? "User"}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-500 truncate">
                {currentUser.email}
              </div>
            </button>
            <div className="flex items-center gap-0.5 shrink-0">
              <Link
                href="/guide"
                aria-label={locale === "vi" ? "Hướng dẫn sử dụng" : "User Guide"}
                title={locale === "vi" ? "Hướng dẫn sử dụng (/guide)" : "User Guide (/guide)"}
                className="p-1.5 rounded-md text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                aria-label={`${t.common.lightMode} / ${t.common.darkMode}`}
                onClick={onToggleTheme}
                title={`${t.common.lightMode} / ${t.common.darkMode}`}
                className="p-1.5 rounded-md text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
              >
                <Sun className="w-3.5 h-3.5 hidden dark:block" aria-hidden="true" />
                <Moon className="w-3.5 h-3.5 block dark:hidden" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t.common.signOut}
                onClick={() => signOut({ callbackUrl: "/login" })}
                title={t.common.signOut}
                className="p-1.5 rounded-md text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
