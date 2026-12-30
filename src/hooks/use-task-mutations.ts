"use client";

import type { Dispatch, SetStateAction } from "react";
import {
  ProjectItem,
  TaskItem,
  TaskStatusType,
  WorkspaceItem,
} from "@/types/app";

interface UseTaskMutationsOptions {
  canEdit: boolean;
  locale: "en" | "vi";
  unknownErrorMessage: string;
  updatedToastMessage: string;
  currentWorkspace: WorkspaceItem | undefined;
  currentProject: ProjectItem | undefined;
  tasks: TaskItem[];
  setTasks: Dispatch<SetStateAction<TaskItem[]>>;
  setSelectedWorkspaceId: Dispatch<SetStateAction<string>>;
  setSelectedProjectId: Dispatch<SetStateAction<string>>;
  refreshWorkspaces: (deletedProjectId?: string) => Promise<void>;
  fetchTasks: (projectId: string) => Promise<void>;
  showToast: (message: string, type?: "success" | "error" | "info") => void;
}

// Hook gom toàn bộ hành động tạo Workspace/Project và cập nhật/kéo-thả Task (Optimistic UI + Rollback khi gặp 409)
export function useTaskMutations({
  canEdit,
  locale,
  unknownErrorMessage,
  updatedToastMessage,
  currentWorkspace,
  currentProject,
  tasks,
  setTasks,
  setSelectedWorkspaceId,
  setSelectedProjectId,
  refreshWorkspaces,
  fetchTasks,
  showToast,
}: UseTaskMutationsOptions) {
  async function handleCreateWorkspace(name: string) {
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "workspace", workspaceName: name }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? unknownErrorMessage, "error");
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
      showToast(data.error ?? unknownErrorMessage, "error");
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
    const prevTasks = tasks;
    const updateMap = new Map(updates.map((u) => [u.id, u]));
    // Optimistic UI: cập nhật ngay thứ tự & trạng thái trên Board
    setTasks((prev) => {
      const next = prev.map((item) => {
        const hit = updateMap.get(item.id);
        return hit
          ? { ...item, status: hit.status, position: hit.position }
          : item;
      });
      return next.sort((a, b) => a.position - b.position);
    });

    const res = await fetch("/api/tasks/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: currentProject.id, items: updates }),
    });
    if (!res.ok) {
      // Hoàn tác ngay lập tức nếu bị Workflow Guard (409) hoặc lỗi mạng
      setTasks(prevTasks);
      const errData = await res.json().catch(() => ({}));
      showToast(errData.error ?? unknownErrorMessage, "error");
    }
    await fetchTasks(currentProject.id);
  }

  async function handleMoveTask(taskId: string, newStatus: TaskStatusType) {
    if (!canEdit) return;
    const prevTasks = tasks;
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId ? { ...item, status: newStatus } : item
      )
    );
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (!res.ok) {
      setTasks(prevTasks);
      const errData = await res.json().catch(() => ({}));
      showToast(errData.error ?? unknownErrorMessage, "error");
    } else {
      showToast(updatedToastMessage, "success");
    }
    if (currentProject?.id) {
      await fetchTasks(currentProject.id);
    }
  }

  async function handleRescheduleTask(taskId: string, newDateKey: string) {
    if (!canEdit) return;
    const prevTasks = tasks;
    const nextIso = `${newDateKey}T12:00:00.000Z`;
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId ? { ...item, dueDate: nextIso } : item
      )
    );

    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dueDate: nextIso }),
    });

    if (!res.ok) {
      setTasks(prevTasks);
      showToast(unknownErrorMessage, "error");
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

  return {
    handleCreateWorkspace,
    handleCreateProject,
    handleReorderTasks,
    handleMoveTask,
    handleRescheduleTask,
  };
}
