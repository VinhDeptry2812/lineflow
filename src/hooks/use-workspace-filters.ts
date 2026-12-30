"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import {
  IssueTypeValue,
  SavedViewItem,
  SprintItem,
  TaskItem,
  TaskPriorityType,
  TaskStatusType,
} from "@/types/app";
import { ActiveTab } from "@/components/workspace/workspace-filter-bar";
import { isTaskOverdue } from "@/lib/utils";
import { extractDateKey, formatDateKey } from "@/lib/calendar";
import {
  isCompletedStatus,
  ProjectStatusConfig,
} from "@/lib/project-schema";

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

interface UseWorkspaceFiltersOptions {
  searchParams: ReadonlyURLSearchParams;
  selectedProjectId: string;
  tasks: TaskItem[];
  activeSprint: SprintItem | null;
  projectStatuses: ProjectStatusConfig[];
  currentUserId: string;
}

// Hook quản lý toàn bộ bộ lọc, chuyển đổi 8 góc nhìn, đồng bộ URL và tính danh sách lọc
export function useWorkspaceFilters({
  searchParams,
  selectedProjectId,
  tasks,
  activeSprint,
  projectStatuses,
  currentUserId,
}: UseWorkspaceFiltersOptions) {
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

  // Đồng bộ URL query params khi người dùng chuyển dự án, góc nhìn hoặc bộ lọc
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

  const epics = useMemo(
    () => tasks.filter((item) => item.type === "EPIC"),
    [tasks]
  );

  const availableLabels = useMemo(() => {
    const set = new Set<string>();
    for (const item of tasks) {
      for (const lb of item.labels ?? []) {
        if (lb.trim()) set.add(lb.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [tasks]);

  // Danh sách công việc của người dùng hiện tại đang quá hạn hoặc đến hạn hôm nay (hỗ trợ Custom Status)
  const dueAlertTasks = useMemo(() => {
    const now = new Date();
    const todayKey = formatDateKey(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    return tasks.filter((item) => {
      if (
        item.assigneeId !== currentUserId ||
        isCompletedStatus(item.status, projectStatuses) ||
        !item.dueDate
      ) {
        return false;
      }
      const key = extractDateKey(item.dueDate);
      return Boolean(key && key <= todayKey);
    });
  }, [tasks, currentUserId, projectStatuses]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((item) => {
      const matchQuery =
        !searchQuery.trim() ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.code.toLowerCase().includes(searchQuery.toLowerCase());
      const matchPriority =
        priorityFilter === "ALL" ||
        item.priority === (priorityFilter as TaskPriorityType);
      const matchType =
        typeFilter === "ALL" ||
        (item.type ?? "TASK") === (typeFilter as IssueTypeValue);
      const matchEpic = epicFilter === "ALL" || item.epicId === epicFilter;
      const matchLabel =
        labelFilter === "ALL" || (item.labels ?? []).includes(labelFilter);
      const matchAssignee =
        activeTab === "mytasks"
          ? item.assigneeId === currentUserId
          : assigneeFilter === "ALL" ||
            (assigneeFilter === "UNASSIGNED"
              ? !item.assigneeId
              : item.assigneeId === assigneeFilter);
      const matchStatus =
        statusFilter === "ALL" || item.status === (statusFilter as TaskStatusType);
      const matchOverdue =
        !overdueOnly || isTaskOverdue(item.dueDate, item.status, projectStatuses);

      // Trên Kanban Board: mặc định tập trung vào Active Sprint (nếu có) trừ khi bật Xem tất cả
      const matchSprintOnBoard =
        activeTab !== "kanban" ||
        showAllBoardTasks ||
        !activeSprint ||
        item.sprintId === activeSprint.id;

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
    currentUserId,
    showAllBoardTasks,
    activeSprint,
    projectStatuses,
  ]);

  // Áp dụng toàn bộ bộ lọc từ một Saved View
  function applySavedViewFilters(view: SavedViewItem) {
    const f = view.filters ?? {};
    setSearchQuery(f.searchQuery ?? "");
    setStatusFilter(f.statusFilter ?? "ALL");
    setPriorityFilter(f.priorityFilter ?? "ALL");
    setAssigneeFilter(f.assigneeFilter ?? "ALL");
    setTypeFilter(f.typeFilter ?? "ALL");
    setEpicFilter(f.epicFilter ?? "ALL");
    setLabelFilter(f.labelFilter ?? "ALL");
    setOverdueOnly(Boolean(f.overdueOnly));
    setActiveTab("list");
  }

  return {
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
  };
}
