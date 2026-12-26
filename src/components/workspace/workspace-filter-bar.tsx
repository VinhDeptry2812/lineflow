"use client";

import {
  Activity,
  BarChart3,
  CheckCircle2,
  Kanban,
  Layers,
  List,
} from "lucide-react";
import {
  ISSUE_TYPE_META,
  IssueTypeValue,
  STATUS_COLUMNS,
  SprintItem,
  TaskItem,
  WorkspaceMemberItem,
} from "@/types/app";
import { cn } from "@/lib/utils";

export type ActiveTab =
  | "kanban"
  | "backlog"
  | "list"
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
  overdueOnly: boolean;
  onToggleOverdue: () => void;
  activeSprint: SprintItem | null;
  showAllBoardTasks: boolean;
  onToggleShowAllBoardTasks: () => void;
  members: WorkspaceMemberItem[];
  epics: TaskItem[];
}

// Thanh chuyển đổi chế độ xem và bộ lọc đa chiều cho Dự án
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
  overdueOnly,
  onToggleOverdue,
  activeSprint,
  showAllBoardTasks,
  onToggleShowAllBoardTasks,
  members,
  epics,
}: WorkspaceFilterBarProps) {
  return (
    <div className="px-4 lg:px-6 py-3 border-b border-zinc-200/60 dark:border-zinc-800/60 flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label="Chế độ xem dự án"
        className="inline-flex rounded-xl bg-zinc-200/70 dark:bg-zinc-900 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "kanban"}
          onClick={() => onChangeTab("kanban")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
            activeTab === "kanban"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          )}
        >
          <Kanban className="w-3.5 h-3.5" aria-hidden="true" /> Kanban
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "backlog"}
          onClick={() => onChangeTab("backlog")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 cursor-pointer",
            activeTab === "backlog"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          )}
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" /> Backlog &amp; Sprints
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "list"}
          onClick={() => onChangeTab("list")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
            activeTab === "list"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          )}
        >
          <List className="w-3.5 h-3.5" aria-hidden="true" /> Danh sách
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "mytasks"}
          onClick={() => onChangeTab("mytasks")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
            activeTab === "mytasks"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          )}
        >
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Việc của tôi
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "analytics"}
          onClick={() => onChangeTab("analytics")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
            activeTab === "analytics"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          )}
        >
          <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" /> Thống kê &amp; AI
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "activity"}
          onClick={() => onChangeTab("activity")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer",
            activeTab === "activity"
              ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          )}
        >
          <Activity className="w-3.5 h-3.5" aria-hidden="true" /> Hoạt động
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Lọc công việc theo tên hoặc mã"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Lọc theo tên hoặc mã…"
          className="text-xs px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 w-40 sm:w-48"
        />
        <select
          aria-label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
        >
          <option value="ALL">Mọi trạng thái</option>
          {STATUS_COLUMNS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc theo độ ưu tiên"
          value={priorityFilter}
          onChange={(e) => onPriorityFilterChange(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
        >
          <option value="ALL">Mọi mức ưu tiên</option>
          <option value="URGENT">Khẩn cấp</option>
          <option value="HIGH">Cao</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="LOW">Thấp</option>
        </select>
        {activeTab !== "mytasks" && (
          <select
            aria-label="Lọc theo người phụ trách"
            value={assigneeFilter}
            onChange={(e) => onAssigneeFilterChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          >
            <option value="ALL">Mọi thành viên</option>
            <option value="UNASSIGNED">Chưa giao</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Lọc theo loại Issue"
          value={typeFilter}
          onChange={(e) => onTypeFilterChange(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60"
        >
          <option value="ALL">Mọi loại Issue</option>
          {(Object.keys(ISSUE_TYPE_META) as IssueTypeValue[]).map((k) => (
            <option key={k} value={k}>
              {ISSUE_TYPE_META[k].label}
            </option>
          ))}
        </select>
        {epics.length > 0 && (
          <select
            aria-label="Lọc theo Epic"
            value={epicFilter}
            onChange={(e) => onEpicFilterChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 max-w-[150px]"
          >
            <option value="ALL">Mọi Epic</option>
            {epics.map((ep) => (
              <option key={ep.id} value={ep.id}>
                {ep.code} — {ep.title}
              </option>
            ))}
          </select>
        )}
        {activeTab === "kanban" && activeSprint && (
          <button
            type="button"
            onClick={onToggleShowAllBoardTasks}
            className={cn(
              "text-xs px-2.5 py-1.5 rounded-lg border transition cursor-pointer",
              showAllBoardTasks
                ? "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-400"
                : "border-teal-500/35 bg-teal-500/15 text-teal-600 dark:text-teal-300"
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
            "text-xs px-2.5 py-1.5 rounded-lg border transition cursor-pointer",
            overdueOnly
              ? "border-rose-500/40 bg-rose-500/15 text-rose-500 dark:text-rose-400"
              : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          )}
        >
          Quá hạn
        </button>
      </div>
    </div>
  );
}
