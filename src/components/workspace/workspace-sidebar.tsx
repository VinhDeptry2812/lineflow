"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import {
  Bookmark,
  FolderKanban,
  Globe2,
  LogOut,
  Moon,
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

interface WorkspaceSidebarProps {
  mobileMenuOpen: boolean;
  onCloseMobile: () => void;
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

// Thanh điều hướng Sidebar bên trái (hỗ trợ cả Desktop và Mobile Drawer)
export function WorkspaceSidebar({
  mobileMenuOpen,
  onCloseMobile,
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
        aria-label="Thanh điều hướng chính"
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#111114] flex flex-col overscroll-contain transition-transform duration-200 ease-out lg:static lg:translate-x-0",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white shadow-sm shadow-indigo-500/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm tracking-[-0.02em] text-slate-900 dark:text-zinc-50" translate="no">
                LineFlow
              </span>
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                AI
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng thanh điều hướng"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3 space-y-5 flex-1 overflow-y-auto">
          {/* Chọn Workspace */}
          <div>
            <div className="flex items-center justify-between px-2 mb-1.5">
              <label
                htmlFor="workspace-select"
                className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
              >
                Workspace ({currentWorkspace?.currentUserRole})
              </label>
              <button
                type="button"
                aria-label="Tạo Workspace mới"
                onClick={() => setNewWorkspaceOpen(!newWorkspaceOpen)}
                title="Tạo Workspace mới"
                className="p-0.5 rounded text-zinc-500 hover:text-indigo-400 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            {newWorkspaceOpen && (
              <form
                onSubmit={handleSubmitWorkspace}
                className="mb-2 p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 space-y-2 modal-surface"
              >
                <input
                  required
                  aria-label="Tên Workspace mới"
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  placeholder="Tên Workspace mới…"
                  className="w-full text-xs px-2 py-1.5 rounded bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
                <button
                  type="submit"
                  className="w-full py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                >
                  Tạo Workspace
                </button>
              </form>
            )}
            <CustomSelect
              id="workspace-select"
              ariaLabel="Chọn Workspace"
              value={currentWorkspace?.id ?? ""}
              onChange={onSelectWorkspace}
              options={workspaces.map((ws) => ({
                value: ws.id,
                label: ws.name,
                badge: `${ws.projects.length} dự án`,
                avatarFallback: ws.name.slice(0, 1).toUpperCase(),
              }))}
              searchable={workspaces.length > 5}
              className="w-full font-medium"
            />
          </div>

          {/* Nút Command Palette */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 text-xs text-zinc-500 hover:border-indigo-500/50 hover:text-zinc-700 dark:hover:text-zinc-300 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              Tìm nhanh…
            </span>
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
              Ctrl&nbsp;K
            </kbd>
          </button>

          {/* Danh sách Dự án */}
          <div>
            <div className="flex items-center justify-between px-2 mb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Dự án
              </span>
              {canEdit && (
                <button
                  type="button"
                  aria-label="Tạo dự án mới"
                  onClick={() => setNewProjectOpen(!newProjectOpen)}
                  className="p-1 rounded-md text-zinc-500 hover:text-indigo-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
                  title="Tạo dự án mới"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {newProjectOpen && (
              <form
                onSubmit={handleSubmitProject}
                className="mb-2 p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 space-y-2 modal-surface"
              >
                <input
                  required
                  aria-label="Tên dự án mới"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="Tên dự án…"
                  className="w-full text-xs px-2 py-1.5 rounded bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
                <input
                  required
                  aria-label="Mã dự án"
                  maxLength={5}
                  value={newProjectKey}
                  onChange={(e) => setNewProjectKey(e.target.value)}
                  placeholder="Mã (vd: APP)…"
                  className="w-full text-xs px-2 py-1.5 rounded bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 uppercase focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
                <button
                  type="submit"
                  className="w-full py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
                >
                  Tạo dự án
                </button>
              </form>
            )}

            <div className="space-y-1">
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
                      "relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
                      isActive
                        ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                        : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-zinc-100"
                    )}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-indigo-500"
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
              <div className="flex items-center justify-between px-2 mb-2">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  <Bookmark className="w-3 h-3" aria-hidden="true" />
                  <span>Chế độ xem đã lưu</span>
                </div>
              </div>
              <div className="space-y-1">
                {savedViews.map((view) => {
                  const canRemove =
                    view.creatorId === currentUser.id ||
                    currentWorkspace?.currentUserRole === "ADMIN";
                  return (
                    <div
                      key={view.id}
                      className="group flex items-center justify-between gap-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.05] pr-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onApplySavedView(view);
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-1.5 text-left text-xs text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                      >
                        <Bookmark
                          className="w-3 h-3 shrink-0 text-indigo-500 dark:text-indigo-400"
                          aria-hidden="true"
                        />
                        <span className="truncate">{view.name}</span>
                        {view.isShared && (
                          <Globe2
                            className="w-3 h-3 shrink-0 text-slate-400 dark:text-zinc-500"
                            aria-label="Chia sẻ toàn Workspace"
                          />
                        )}
                      </button>
                      {canRemove && onDeleteSavedView && (
                        <button
                          type="button"
                          aria-label={`Xóa chế độ xem ${view.name}`}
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
            <div className="flex items-center justify-between px-2 mb-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                <Users className="w-3 h-3" aria-hidden="true" />
                <span>Thành viên</span>
                <span className="tabular-nums">({currentWorkspace?.members.length ?? 0})</span>
              </div>
              <button
                type="button"
                onClick={onOpenMembers}
                className="text-[11px] font-medium text-indigo-500 dark:text-indigo-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded cursor-pointer"
              >
                Quản lý
              </button>
            </div>
            <div className="space-y-1.5 px-2">
              {currentWorkspace?.members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between text-xs text-zinc-500"
                >
                  <span className="truncate text-zinc-700 dark:text-zinc-300">
                    {m.user.name}
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chân Sidebar: Người dùng & Đăng xuất */}
        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            title="Cài đặt hồ sơ cá nhân"
            className="min-w-0 text-left hover:opacity-80 transition cursor-pointer"
          >
            <div className="text-xs font-medium truncate">{currentUser.name ?? "User"}</div>
            <div className="text-[11px] text-zinc-500 truncate">{currentUser.email}</div>
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Đổi giao diện Sáng hoặc Tối"
              onClick={onToggleTheme}
              title="Đổi giao diện Sáng/Tối"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
            >
              <Sun className="w-4 h-4 hidden dark:block" aria-hidden="true" />
              <Moon className="w-4 h-4 block dark:hidden" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Đăng xuất"
              onClick={() => signOut({ callbackUrl: "/login" })}
              title="Đăng xuất"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
