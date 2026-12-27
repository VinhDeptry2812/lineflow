"use client";

import { useEffect, useState } from "react";
import { Settings, ShieldCheck, Trash2, X, Zap } from "lucide-react";
import { ProjectItem, WorkspaceItem } from "@/types/app";
import { useToast } from "@/components/ui/toast";
import { parseWorkflowConfig, ProjectWorkflowConfig } from "@/lib/workflow";

interface ProjectSettingsModalProps {
  open: boolean;
  workspace: WorkspaceItem;
  project: ProjectItem | undefined;
  isAdmin: boolean;
  canEdit: boolean;
  onClose: () => void;
  onUpdated: (deletedProjectId?: string) => Promise<void>;
}

// Modal chỉnh sửa thông tin Workspace & Dự án
export function ProjectSettingsModal(props: ProjectSettingsModalProps) {
  if (!props.open) return null;
  return (
    <ProjectSettingsModalContent
      key={`${props.workspace.id}-${props.project?.id ?? "none"}`}
      {...props}
    />
  );
}

// Nội dung form cài đặt Workspace & Dự án
function ProjectSettingsModalContent({
  workspace,
  project,
  isAdmin,
  canEdit,
  onClose,
  onUpdated,
}: ProjectSettingsModalProps) {
  const { showToast } = useToast();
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
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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
          showToast(err.error ?? "Không thể đổi tên Workspace", "error");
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
                wipNum && Number.isFinite(wipNum) && wipNum >= 1 ? Math.round(wipNum) : null,
            },
          }),
        });
        if (!pRes.ok) {
          const err = await pRes.json().catch(() => ({}));
          showToast(err.error ?? "Không thể cập nhật dự án", "error");
          return;
        }
      }

      showToast("Đã lưu cài đặt dự án", "success");
      await onUpdated();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProject() {
    if (!project || !isAdmin) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Không thể xóa dự án", "error");
        return;
      }
      showToast(`Đã xóa dự án ${project.name}`, "success");
      await onUpdated(project.id);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-settings-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 id="project-settings-title" className="text-sm font-semibold tracking-[-0.01em]">
              Cài đặt Workspace &amp; Dự án
            </h3>
          </div>
          <button
            type="button"
            aria-label="Đóng cài đặt dự án"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div>
            <label htmlFor="settings-ws-name" className="block text-xs text-zinc-400 mb-1">
              Tên Workspace
            </label>
            <input
              id="settings-ws-name"
              disabled={!isAdmin}
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          {project && (
            <>
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
                <div className="col-span-2">
                  <label htmlFor="settings-proj-name" className="block text-xs text-zinc-400 mb-1">
                    Tên dự án
                  </label>
                  <input
                    id="settings-proj-name"
                    required
                    disabled={!canEdit}
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                </div>
                <div>
                  <label htmlFor="settings-proj-key" className="block text-xs text-zinc-400 mb-1">
                    Mã dự án
                  </label>
                  <input
                    id="settings-proj-key"
                    required
                    maxLength={5}
                    disabled={!canEdit}
                    value={projKey}
                    onChange={(e) => setProjKey(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm font-mono uppercase disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="settings-proj-desc" className="block text-xs text-zinc-400 mb-1">
                  Mô tả dự án
                </label>
                <textarea
                  id="settings-proj-desc"
                  rows={2}
                  disabled={!canEdit}
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder="Mục tiêu và phạm vi của dự án…"
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
              </div>

              {/* Khu vực cấu hình Workflow Guards, WIP Limit & Automation Rules */}
              <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                    Workflow Guards &amp; Giới hạn WIP
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="settings-wip-limit" className="text-[11px] text-slate-500 dark:text-zinc-400">
                      WIP Đang làm:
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
                      className="w-14 text-center rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2 py-1 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    />
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-slate-600 dark:text-zinc-300">
                      Chặn chuyển sang Hoàn thành nếu còn công việc chặn (Blocker)
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={wfConfig.blockDoneIfBlocked}
                      onChange={(e) =>
                        setWfConfig((p) => ({ ...p, blockDoneIfBlocked: e.target.checked }))
                      }
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-slate-600 dark:text-zinc-300">
                      Chặn chuyển sang Hoàn thành nếu còn Subtask chưa tick xong
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={wfConfig.blockDoneIfOpenSubtasks}
                      onChange={(e) =>
                        setWfConfig((p) => ({ ...p, blockDoneIfOpenSubtasks: e.target.checked }))
                      }
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2 text-xs">
                  <div className="font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                    Luật tự động hóa (Automation)
                  </div>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-slate-600 dark:text-zinc-300">
                      Tự động chuyển sang Hoàn thành khi 100% Subtasks đã xong
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={wfConfig.autoDoneOnAllSubtasks}
                      onChange={(e) =>
                        setWfConfig((p) => ({ ...p, autoDoneOnAllSubtasks: e.target.checked }))
                      }
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-slate-600 dark:text-zinc-300">
                      Tự động chuyển TODO → Đang thực hiện khi gán người phụ trách
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={wfConfig.autoInProgressOnAssign}
                      onChange={(e) =>
                        setWfConfig((p) => ({ ...p, autoInProgressOnAssign: e.target.checked }))
                      }
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-slate-600 dark:text-zinc-300">
                      Tự động báo cho người phụ trách khi Blocker hoàn thành
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={wfConfig.notifyOnUnblock}
                      onChange={(e) =>
                        setWfConfig((p) => ({ ...p, notifyOnUnblock: e.target.checked }))
                      }
                      className="accent-indigo-600 w-4 h-4 rounded"
                    />
                  </label>
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/[0.08]">
            <div>
              {isAdmin && project && workspace.projects.length > 1 && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDeleteProject}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium cursor-pointer"
                    >
                      Xác nhận xóa dự án
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Xóa dự án
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
              >
                Đóng
              </button>
              {(isAdmin || canEdit) && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 text-xs font-semibold tactile-press cursor-pointer"
                >
                  {saving ? "Đang lưu…" : "Lưu thay đổi"}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
