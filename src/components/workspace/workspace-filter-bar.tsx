"use client";

import { useState } from "react";
import {
  Activity,
  BarChart3,
  BookmarkPlus,
  CalendarDays,
  CheckCircle2,
  GanttChart,
  Kanban,
  Layers,
  List,
  Search,
} from "lucide-react";
import {
  SprintItem,
  TaskItem,
  WorkspaceMemberItem,
} from "@/types/app";
import { cn } from "@/lib/utils";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  ProjectIssueTypeConfig,
  ProjectStatusConfig,
  SCHEMA_COLOR_META,
} from "@/lib/project-schema";

export type ActiveTab =
  | "kanban"
  | "backlog"
  | "list"
  | "calendar"
  | "timeline"
  | "mytasks"
  | "analytics"
  | "activity";

interface WorkspaceFilterBarProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  priorityFilter: string;
  onPriorityFilterChange: (value: string) => void;
  assigneeFilter: string;
  onAssigneeFilterChange: (value: string) => void;
  typeFilter: string;
  onTypeFilterChange: (value: string) => void;
  epicFilter: string;
  onEpicFilterChange: (value: string) => void;
  labelFilter: string;
  onLabelFilterChange: (value: string) => void;
  overdueOnly: boolean;
  onToggleOverdue: () => void;
  activeSprint: SprintItem | null;
  showAllBoardTasks: boolean;
  onToggleShowAllBoardTasks: () => void;
  members: WorkspaceMemberItem[];
  epics: TaskItem[];
  availableLabels: string[];
  statuses?: ProjectStatusConfig[];
  issueTypes?: ProjectIssueTypeConfig[];
  onSaveView?: (name: string, isShared: boolean) => Promise<boolean>;
}

const TAB_ITEMS: { id: ActiveTab; label: string; icon: typeof Kanban }[] = [
  { id: "kanban", label: "Kanban", icon: Kanban },
  { id: "backlog", label: "Backlog & Sprints", icon: Layers },
  { id: "list", label: "Danh sách", icon: List },
  { id: "calendar", label: "Lịch", icon: CalendarDays },
  { id: "timeline", label: "Timeline", icon: GanttChart },
  { id: "mytasks", label: "Việc của tôi", icon: CheckCircle2 },
  { id: "analytics", label: "Thống kê & AI", icon: BarChart3 },
  { id: "activity", label: "Hoạt động", icon: Activity },
];

// Thanh chuyển đổi chế độ xem và bộ lọc đa chiều chuẩn Precision App Shell
export function WorkspaceFilterBar({
  activeTab,
  onChangeTab,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  priorityFilter,
  onPriorityFilterChange,
  assigneeFilter,
  onAssigneeFilterChange,
  typeFilter,
  onTypeFilterChange,
  epicFilter,
  onEpicFilterChange,
  labelFilter,
  onLabelFilterChange,
  overdueOnly,
  onToggleOverdue,
  activeSprint,
  showAllBoardTasks,
  onToggleShowAllBoardTasks,
  members,
  epics,
  availableLabels,
  statuses = DEFAULT_PROJECT_STATUSES,
  issueTypes = DEFAULT_PROJECT_ISSUE_TYPES,
  onSaveView,
}: WorkspaceFilterBarProps) {
  const { t } = useI18n();
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [savingView, setSavingView] = useState(false);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      statusFilter !== "ALL" ||
      priorityFilter !== "ALL" ||
      assigneeFilter !== "ALL" ||
      typeFilter !== "ALL" ||
      epicFilter !== "ALL" ||
      labelFilter !== "ALL" ||
      overdueOnly
  );

  async function handleSaveViewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSaveView || !viewName.trim()) return;
    setSavingView(true);
    try {
      const ok = await onSaveView(viewName.trim(), isShared);
      if (ok) {
        setViewName("");
        setIsShared(false);
        setSaveOpen(false);
      }
    } finally {
      setSavingView(false);
    }
  }
  return (
    <div className="px-4 lg:px-6 py-2.5 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0d0d10]/80 flex flex-wrap items-center justify-between gap-2.5">
      {/* Thanh chuyển tab dạng Segmented Control */}
      <div
        role="tablist"
        aria-label="Chế độ xem dự án"
        className="inline-flex flex-wrap items-center gap-0.5 rounded-xl bg-slate-200/70 dark:bg-white/[0.05] p-1 border border-slate-200/80 dark:border-white/[0.06]"
      >
        {TAB_ITEMS.map(({ id, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeTab(id)}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
                isActive
                  ? "bg-white dark:bg-[#1c1c21] text-indigo-700 dark:text-indigo-300 shadow-xs ring-1 ring-slate-200/80 dark:ring-white/10"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
              )}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.nav.tabs[id]}</span>
            </button>
          );
        })}
      </div>

      {/* Bộ lọc đa chiều */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Lọc công việc theo tên hoặc mã"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Lọc theo tên, mã…"
            className="h-8 text-xs pl-8 pr-2.5 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 w-40 sm:w-48 transition"
          />
        </div>

        <CustomSelect
          ariaLabel="Lọc theo trạng thái"
          value={statusFilter}
          onChange={onStatusFilterChange}
          searchable={false}
          size="xs"
          className="h-8 bg-white dark:bg-[#111114]"
          options={[
            { value: "ALL", label: t.common.all },
            ...statuses.map((c) => ({
              value: c.id,
              label: c.label,
              dotClass: SCHEMA_COLOR_META[c.color]?.dot ?? "bg-slate-400",
            })),
          ]}
        />

        <CustomSelect
          ariaLabel="Lọc theo độ ưu tiên"
          value={priorityFilter}
          onChange={onPriorityFilterChange}
          searchable={false}
          size="xs"
          className="h-8 bg-white dark:bg-[#111114]"
          options={[
            { value: "ALL", label: "Mọi mức ưu tiên" },
            { value: "URGENT", label: "Khẩn cấp", dotClass: "bg-rose-500" },
            { value: "HIGH", label: "Cao", dotClass: "bg-amber-500" },
            { value: "MEDIUM", label: "Trung bình", dotClass: "bg-indigo-500" },
            { value: "LOW", label: "Thấp", dotClass: "bg-slate-400" },
          ]}
        />

        {activeTab !== "mytasks" && (
          <CustomSelect
            ariaLabel="Lọc theo người phụ trách"
            value={assigneeFilter}
            onChange={onAssigneeFilterChange}
            searchable={members.length > 4}
            searchPlaceholder="Tìm thành viên…"
            size="xs"
            className="h-8 bg-white dark:bg-[#111114]"
            options={[
              { value: "ALL", label: "Mọi thành viên" },
              { value: "UNASSIGNED", label: "Chưa giao", dotClass: "bg-slate-400" },
              ...members.map((m) => ({
                value: m.user.id,
                label: m.user.name,
                avatarFallback: m.user.name.slice(0, 1).toUpperCase(),
              })),
            ]}
          />
        )}

        <CustomSelect
          ariaLabel="Lọc theo loại Issue"
          value={typeFilter}
          onChange={onTypeFilterChange}
          searchable={false}
          size="xs"
          className="h-8 bg-white dark:bg-[#111114]"
          options={[
            { value: "ALL", label: t.common.all },
            ...issueTypes.map((it) => ({
              value: it.id,
              label: it.label,
              badge: it.shortLabel,
            })),
          ]}
        />

        {epics.length > 0 && (
          <CustomSelect
            ariaLabel="Lọc theo Epic"
            value={epicFilter}
            onChange={onEpicFilterChange}
            searchable
            searchPlaceholder="Tìm Epic…"
            size="xs"
            className="h-8 max-w-[165px] bg-white dark:bg-[#111114]"
            options={[
              { value: "ALL", label: "Mọi Epic" },
              ...epics.map((ep) => ({
                value: ep.id,
                label: ep.title,
                badge: ep.code,
              })),
            ]}
          />
        )}

        {availableLabels.length > 0 && (
          <CustomSelect
            ariaLabel="Lọc theo Nhãn"
            value={labelFilter}
            onChange={onLabelFilterChange}
            searchable={availableLabels.length > 5}
            searchPlaceholder="Tìm nhãn…"
            size="xs"
            className="h-8 max-w-[150px] bg-white dark:bg-[#111114]"
            options={[
              { value: "ALL", label: "Mọi nhãn" },
              ...availableLabels.map((lb) => ({
                value: lb,
                label: `#${lb}`,
              })),
            ]}
          />
        )}

        {activeTab === "kanban" && activeSprint && (
          <button
            type="button"
            onClick={onToggleShowAllBoardTasks}
            className={cn(
              "h-8 text-xs px-2.5 rounded-lg border font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
              showAllBoardTasks
                ? "border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-500 dark:text-zinc-400"
                : "border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
            )}
            title="Chuyển đổi giữa Active Sprint và toàn bộ Task"
          >
            {showAllBoardTasks
              ? "Đang xem: Tất cả"
              : `Sprint: ${activeSprint.name.split("—")[0].trim()}`}
          </button>
        )}

        <button
          type="button"
          aria-pressed={overdueOnly}
          onClick={onToggleOverdue}
          className={cn(
            "h-8 text-xs px-2.5 rounded-lg border font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 cursor-pointer",
            overdueOnly
              ? "border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-400"
              : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
          )}
        >
          Quá hạn
        </button>

        {/* Nút lưu bộ lọc hiện tại thành Saved View trên Sidebar */}
        {onSaveView && hasActiveFilters && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setSaveOpen((v) => !v)}
              className="h-8 text-xs px-2.5 rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/80 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Lưu view
            </button>
            {saveOpen && (
              <form
                onSubmit={handleSaveViewSubmit}
                className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111114] shadow-xl p-3 space-y-2.5 z-30"
              >
                <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                  Lưu chế độ xem hiện tại
                </div>
                <input
                  required
                  minLength={2}
                  maxLength={60}
                  value={viewName}
                  onChange={(e) => setViewName(e.target.value)}
                  placeholder="Ví dụ: Bug gấp của tôi…"
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500"
                />
                <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isShared}
                    onChange={(e) => setIsShared(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  Chia sẻ cho toàn Workspace
                </label>
                <div className="flex justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setSaveOpen(false)}
                    className="px-2.5 py-1 rounded-md text-xs text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={savingView || viewName.trim().length < 2}
                    className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                  >
                    {savingView ? "Đang lưu…" : "Lưu lại"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
