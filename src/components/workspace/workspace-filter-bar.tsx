"use client";

import { useState } from "react";
import {
  BookmarkPlus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  SprintItem,
  TaskItem,
  TaskPriorityType,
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
  totalMatchedCount?: number;
  totalProjectCount?: number;
  syncStatusLabel?: string | null;
}

const MOBILE_TAB_ORDER: ActiveTab[] = [
  "kanban",
  "backlog",
  "list",
  "calendar",
  "timeline",
  "mytasks",
  "analytics",
  "activity",
];

// Thanh Tìm kiếm & Bộ lọc chuyên dụng rộng rãi (sau khi 8 Góc nhìn chuyển sang Sidebar trái kiểu Linear)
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
  totalMatchedCount,
  totalProjectCount,
  syncStatusLabel,
}: WorkspaceFilterBarProps) {
  const { t, locale, getStatusLabel, getPriorityLabel, getIssueTypeLabel } =
    useI18n();
  const [saveOpen, setSaveOpen] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [viewName, setViewName] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [savingView, setSavingView] = useState(false);

  const activeFilterCount =
    (statusFilter !== "ALL" ? 1 : 0) +
    (priorityFilter !== "ALL" ? 1 : 0) +
    (assigneeFilter !== "ALL" ? 1 : 0) +
    (typeFilter !== "ALL" ? 1 : 0) +
    (epicFilter !== "ALL" ? 1 : 0) +
    (labelFilter !== "ALL" ? 1 : 0) +
    (overdueOnly ? 1 : 0);

  const hasActiveFilters = Boolean(searchQuery.trim() || activeFilterCount > 0);

  function handleResetFilters() {
    onSearchChange("");
    onStatusFilterChange("ALL");
    onPriorityFilterChange("ALL");
    onAssigneeFilterChange("ALL");
    onTypeFilterChange("ALL");
    onEpicFilterChange("ALL");
    onLabelFilterChange("ALL");
    if (overdueOnly) onToggleOverdue();
  }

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

  // Tạo danh sách Active Filter Chips để xóa từng điều kiện trong 1 chạm
  const activeChips: Array<{ id: string; label: string; onClear: () => void }> =
    [];
  if (statusFilter !== "ALL") {
    const st = statuses.find((s) => s.id === statusFilter);
    activeChips.push({
      id: "status",
      label: `${t.task.statusLabel}: ${getStatusLabel(statusFilter, st?.label)}`,
      onClear: () => onStatusFilterChange("ALL"),
    });
  }
  if (priorityFilter !== "ALL") {
    activeChips.push({
      id: "priority",
      label: `${t.task.priorityLabel}: ${getPriorityLabel(priorityFilter as TaskPriorityType)}`,
      onClear: () => onPriorityFilterChange("ALL"),
    });
  }
  if (assigneeFilter !== "ALL" && activeTab !== "mytasks") {
    const memberName =
      assigneeFilter === "UNASSIGNED"
        ? t.common.unassigned
        : members.find((m) => m.user.id === assigneeFilter)?.user.name ??
          assigneeFilter;
    activeChips.push({
      id: "assignee",
      label: `${t.task.assigneeLabel}: ${memberName}`,
      onClear: () => onAssigneeFilterChange("ALL"),
    });
  }
  if (typeFilter !== "ALL") {
    const it = issueTypes.find((x) => x.id === typeFilter);
    activeChips.push({
      id: "type",
      label: `${t.task.typeLabel}: ${getIssueTypeLabel(typeFilter, it?.label)}`,
      onClear: () => onTypeFilterChange("ALL"),
    });
  }
  if (epicFilter !== "ALL") {
    const ep = epics.find((x) => x.id === epicFilter);
    activeChips.push({
      id: "epic",
      label: `Epic: ${ep ? ep.code : epicFilter}`,
      onClear: () => onEpicFilterChange("ALL"),
    });
  }
  if (labelFilter !== "ALL") {
    activeChips.push({
      id: "label",
      label: `#${labelFilter}`,
      onClear: () => onLabelFilterChange("ALL"),
    });
  }
  if (overdueOnly) {
    activeChips.push({
      id: "overdue",
      label: t.filter.overdueOnly,
      onClear: onToggleOverdue,
    });
  }

  return (
    <div className="px-3 lg:px-5 py-2 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#0d0d10]/85 space-y-2">
      {/* Hàng 1: Ô tìm kiếm rộng rãi + chuyển góc nhìn nhanh trên Mobile + Sprint/Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-1 min-w-[220px] items-center gap-2">
          {/* Chọn góc nhìn gọn chỉ hiển thị trên Mobile/Tablet khi Sidebar ẩn */}
          <div className="lg:hidden shrink-0">
            <CustomSelect
              ariaLabel={t.modals.commandGroupViews}
              value={activeTab}
              onChange={(val) => onChangeTab(val as ActiveTab)}
              searchable={false}
              size="xs"
              className="h-8 bg-white dark:bg-[#111114]"
              options={MOBILE_TAB_ORDER.map((id) => ({
                value: id,
                label: t.nav.tabs[id],
              }))}
            />
          </div>

          {/* Ô tìm kiếm rộng rãi không bị cắt chữ placeholder */}
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={t.filter.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.filter.searchPlaceholder}
              className="w-full h-8 text-control pl-8 pr-3 rounded-lg bg-slate-50/80 dark:bg-[#141418] border border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 focus-visible:border-indigo-500 transition-colors"
            />
          </div>

          {typeof totalMatchedCount === "number" &&
            typeof totalProjectCount === "number" &&
            totalProjectCount > 0 && (
              <span className="hidden md:inline-flex items-center text-xs text-slate-500 dark:text-zinc-400 tabular-nums shrink-0">
                {locale === "vi"
                  ? `${totalMatchedCount}/${totalProjectCount} việc`
                  : `${totalMatchedCount}/${totalProjectCount} tasks`}
              </span>
            )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {syncStatusLabel && (
            <span className="hidden xl:inline-flex items-center gap-1.5 text-micro text-slate-500 dark:text-zinc-400 px-2 py-1 rounded-md bg-slate-100/80 dark:bg-white/[0.04]">
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              {syncStatusLabel}
            </span>
          )}

          {activeTab === "kanban" && activeSprint && (
            <button
              type="button"
              onClick={onToggleShowAllBoardTasks}
              className={cn(
                "h-8 text-control px-2.5 rounded-lg border font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
                showAllBoardTasks
                  ? "border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-600 dark:text-zinc-400"
                  : "border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
              )}
              title={`${t.filter.activeSprintOnly} / ${t.filter.showAllTasks}`}
            >
              {showAllBoardTasks
                ? t.filter.showAllTasks
                : activeSprint.name.split("—")[0].trim()}
            </button>
          )}

          <button
            type="button"
            aria-expanded={filtersExpanded}
            onClick={() => setFiltersExpanded((v) => !v)}
            className={cn(
              "h-8 text-control px-2.5 rounded-lg border font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
              filtersExpanded || activeFilterCount > 0
                ? "border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.filter.filtersBtn}</span>
            {activeFilterCount > 0 && (
              <span className="font-mono text-micro px-1.5 rounded bg-indigo-600 text-white tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              title={t.filter.clearFilters}
              className="h-8 text-control px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 inline-flex items-center gap-1 tactile-press cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.common.clear}</span>
            </button>
          )}

          {onSaveView && hasActiveFilters && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setSaveOpen((v) => !v)}
                className="h-8 text-control px-2.5 rounded-lg btn-ai-subtle font-medium inline-flex items-center gap-1.5 tactile-press cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.filter.saveView}</span>
              </button>
              {saveOpen && (
                <form
                  onSubmit={handleSaveViewSubmit}
                  className="absolute right-0 top-full mt-1.5 w-64 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111114] shadow-xl p-3 space-y-2.5 z-30 modal-surface"
                >
                  <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                    {t.filter.saveView}
                  </div>
                  <input
                    required
                    minLength={2}
                    maxLength={60}
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    placeholder={t.filter.saveViewPlaceholder}
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isShared}
                      onChange={(e) => setIsShared(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    {t.filter.shareWithWorkspace}
                  </label>
                  <div className="flex justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setSaveOpen(false)}
                      className="px-2.5 py-1 rounded-md text-xs text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {t.common.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={savingView || viewName.trim().length < 2}
                      className="px-2.5 py-1 rounded-md btn-primary disabled:opacity-50 text-xs font-medium cursor-pointer"
                    >
                      {savingView ? t.common.saving : t.common.save}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Hàng Active Filter Chips: xóa nhanh từng bộ lọc trong 1 chạm */}
      {activeChips.length > 0 && !filtersExpanded && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {activeChips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                aria-label={`${t.common.clear} ${chip.label}`}
                onClick={chip.onClear}
                className="hover:text-indigo-950 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Khay Bộ lọc mở rộng */}
      {filtersExpanded && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-100 dark:border-white/[0.06]">
          <CustomSelect
            ariaLabel={t.filter.allStatuses}
            value={statusFilter}
            onChange={onStatusFilterChange}
            searchable={false}
            size="xs"
            className="h-8 bg-white dark:bg-[#111114]"
            options={[
              { value: "ALL", label: t.filter.allStatuses },
              ...statuses.map((c) => ({
                value: c.id,
                label: getStatusLabel(c.id, c.label),
                dotClass: SCHEMA_COLOR_META[c.color]?.dot ?? "bg-slate-400",
              })),
            ]}
          />

          <CustomSelect
            ariaLabel={t.filter.allPriorities}
            value={priorityFilter}
            onChange={onPriorityFilterChange}
            searchable={false}
            size="xs"
            className="h-8 bg-white dark:bg-[#111114]"
            options={[
              { value: "ALL", label: t.filter.allPriorities },
              { value: "URGENT", label: getPriorityLabel("URGENT"), dotClass: "bg-rose-500" },
              { value: "HIGH", label: getPriorityLabel("HIGH"), dotClass: "bg-amber-500" },
              { value: "MEDIUM", label: getPriorityLabel("MEDIUM"), dotClass: "bg-indigo-500" },
              { value: "LOW", label: getPriorityLabel("LOW"), dotClass: "bg-slate-400" },
            ]}
          />

          {activeTab !== "mytasks" && (
            <CustomSelect
              ariaLabel={t.filter.allAssignees}
              value={assigneeFilter}
              onChange={onAssigneeFilterChange}
              searchable={members.length > 4}
              searchPlaceholder={t.common.search}
              size="xs"
              className="h-8 bg-white dark:bg-[#111114]"
              options={[
                { value: "ALL", label: t.filter.allAssignees },
                { value: "UNASSIGNED", label: t.common.unassigned, dotClass: "bg-slate-400" },
                ...members.map((m) => ({
                  value: m.user.id,
                  label: m.user.name,
                  avatarFallback: m.user.name.slice(0, 1).toUpperCase(),
                })),
              ]}
            />
          )}

          <CustomSelect
            ariaLabel={t.filter.allTypes}
            value={typeFilter}
            onChange={onTypeFilterChange}
            searchable={false}
            size="xs"
            className="h-8 bg-white dark:bg-[#111114]"
            options={[
              { value: "ALL", label: t.filter.allTypes },
              ...issueTypes.map((it) => ({
                value: it.id,
                label: getIssueTypeLabel(it.id, it.label),
                badge: it.shortLabel,
              })),
            ]}
          />

          {epics.length > 0 && (
            <CustomSelect
              ariaLabel={t.filter.allEpics}
              value={epicFilter}
              onChange={onEpicFilterChange}
              searchable
              searchPlaceholder={t.common.search}
              size="xs"
              className="h-8 max-w-[175px] bg-white dark:bg-[#111114]"
              options={[
                { value: "ALL", label: t.filter.allEpics },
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
              ariaLabel={t.filter.allLabels}
              value={labelFilter}
              onChange={onLabelFilterChange}
              searchable={availableLabels.length > 5}
              searchPlaceholder={t.common.search}
              size="xs"
              className="h-8 max-w-[160px] bg-white dark:bg-[#111114]"
              options={[
                { value: "ALL", label: t.filter.allLabels },
                ...availableLabels.map((lb) => ({
                  value: lb,
                  label: `#${lb}`,
                })),
              ]}
            />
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
            {t.filter.overdueOnly}
          </button>
        </div>
      )}
    </div>
  );
}
