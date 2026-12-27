"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Kanban,
  Layers,
  Plus,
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
import { cn } from "@/lib/utils";

interface ProjectSettingsModalProps {
  open: boolean;
  workspace: WorkspaceItem;
  project: ProjectItem | undefined;
  isAdmin: boolean;
  canEdit: boolean; // Quyền project:settings (MANAGER / ADMIN / OWNER)
  onClose: () => void;
  onUpdated: (deletedProjectId?: string) => Promise<void>;
}

type SettingsTab = "general" | "statuses" | "types";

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

// Modal cài đặt Workspace & Dự án 3 Tab: Chung & Workflow · Cột Trạng thái · Loại Công việc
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

  // Custom Statuses & Custom Issue Types
  const [statuses, setStatuses] = useState<ProjectStatusConfig[]>(() =>
    parseProjectStatuses(project?.customStatuses)
  );
  const [issueTypes, setIssueTypes] = useState<ProjectIssueTypeConfig[]>(() =>
    parseProjectIssueTypes(project?.customIssueTypes)
  );

  // Dữ liệu migration khi người dùng xóa Status/Type đang có task sử dụng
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

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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
    setIssueTypes((prev) => prev.filter((t) => t.id !== id));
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
                wipNum && Number.isFinite(wipNum) && wipNum >= 1 ? Math.round(wipNum) : null,
            },
            customStatuses: statuses,
            customIssueTypes: issueTypes,
            statusMigrations,
            typeMigrations,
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
              defaults[m.type] = issueTypes.find((x) => x.id !== "EPIC")?.id ?? "TASK";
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
        showToast(err.error ?? "Failed to delete project", "error");
        return;
      }
      showToast(
        locale === "vi" ? `Đã xóa dự án ${project.name}` : `Deleted project ${project.name}`,
        "success"
      );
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
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 id="project-settings-title" className="text-sm font-semibold">
              {t.settings.title}
            </h3>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Tab */}
        <div className="px-6 pt-3 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("general")}
            className={cn(
              "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 cursor-pointer",
              activeTab === "general"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-zinc-400"
            )}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {t.settings.tabGeneral}
          </button>
          {project && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("statuses")}
                className={cn(
                  "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 cursor-pointer",
                  activeTab === "statuses"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 dark:text-zinc-400"
                )}
              >
                <Kanban className="w-3.5 h-3.5" aria-hidden="true" />
                {t.settings.tabStatuses} ({statuses.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("types")}
                className={cn(
                  "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 cursor-pointer",
                  activeTab === "types"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 dark:text-zinc-400"
                )}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                {t.settings.tabIssueTypes} ({issueTypes.length})
              </button>
            </>
          )}
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
          {!canEdit && (
            <div className="rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              {t.settings.readOnlyManagerNotice}
            </div>
          )}

          {/* Hộp chọn đích di chuyển task khi xóa Status / Issue Type */}
          {(missingStatusMigrations.length > 0 || missingTypeMigrations.length > 0) && (
            <div className="rounded-xl border border-amber-400 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4 space-y-3">
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                {t.settings.migrationTitle}
              </div>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {t.settings.migrationDesc}
              </p>
              {missingStatusMigrations.map((m) => (
                <div key={m.status} className="flex items-center justify-between gap-2 text-xs">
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
                <div key={m.type} className="flex items-center justify-between gap-2 text-xs">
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

          {/* TAB 1: Chung & Workflow */}
          {activeTab === "general" && (
            <>
              <div>
                <label htmlFor="settings-ws-name" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                  {t.settings.workspaceName}
                </label>
                <input
                  id="settings-ws-name"
                  disabled={!isAdmin}
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-sm disabled:opacity-60"
                />
              </div>

              {project && (
                <>
                  <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
                    <div className="col-span-2">
                      <label htmlFor="settings-proj-name" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                        {t.settings.projectName}
                      </label>
                      <input
                        id="settings-proj-name"
                        required
                        disabled={!canEdit}
                        value={projName}
                        onChange={(e) => setProjName(e.target.value)}
                        className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-sm disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label htmlFor="settings-proj-key" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                        {t.settings.projectKey}
                      </label>
                      <input
                        id="settings-proj-key"
                        required
                        maxLength={5}
                        disabled={!canEdit}
                        value={projKey}
                        onChange={(e) => setProjKey(e.target.value)}
                        className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-sm font-mono uppercase disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="settings-proj-desc" className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                      {t.settings.projectDesc}
                    </label>
                    <textarea
                      id="settings-proj-desc"
                      rows={2}
                      disabled={!canEdit}
                      value={projDesc}
                      onChange={(e) => setProjDesc(e.target.value)}
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs disabled:opacity-60"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                        {t.settings.workflowGuards}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label htmlFor="settings-wip-limit" className="text-[11px] text-slate-500">
                          WIP Default:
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
                          className="w-14 text-center rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2 py-1 text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <span className="text-slate-600 dark:text-zinc-300">
                          {locale === "vi"
                            ? "Chặn chuyển sang Hoàn thành nếu còn công việc chặn (Blocker)"
                            : "Block moving to Completed while open blockers exist"}
                        </span>
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={wfConfig.blockDoneIfBlocked}
                          onChange={(e) =>
                            setWfConfig((p) => ({ ...p, blockDoneIfBlocked: e.target.checked }))
                          }
                          className="accent-indigo-600 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <span className="text-slate-600 dark:text-zinc-300">
                          {locale === "vi"
                            ? "Chặn chuyển sang Hoàn thành nếu còn Subtask chưa tick xong"
                            : "Block moving to Completed while subtasks remain open"}
                        </span>
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={wfConfig.blockDoneIfOpenSubtasks}
                          onChange={(e) =>
                            setWfConfig((p) => ({
                              ...p,
                              blockDoneIfOpenSubtasks: e.target.checked,
                            }))
                          }
                          className="accent-indigo-600 w-4 h-4"
                        />
                      </label>
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2 text-xs">
                      <div className="font-semibold inline-flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                        Automation
                      </div>
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <span className="text-slate-600 dark:text-zinc-300">
                          {locale === "vi"
                            ? "Tự động hoàn thành Task khi 100% Subtasks đã xong"
                            : "Auto-complete parent task when all subtasks are done"}
                        </span>
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={wfConfig.autoDoneOnAllSubtasks}
                          onChange={(e) =>
                            setWfConfig((p) => ({
                              ...p,
                              autoDoneOnAllSubtasks: e.target.checked,
                            }))
                          }
                          className="accent-indigo-600 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <span className="text-slate-600 dark:text-zinc-300">
                          {locale === "vi"
                            ? "Tự động chuyển sang Đang làm khi gán người phụ trách"
                            : "Auto-move from To Do to Active when assigned"}
                        </span>
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={wfConfig.autoInProgressOnAssign}
                          onChange={(e) =>
                            setWfConfig((p) => ({
                              ...p,
                              autoInProgressOnAssign: e.target.checked,
                            }))
                          }
                          className="accent-indigo-600 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 cursor-pointer">
                        <span className="text-slate-600 dark:text-zinc-300">
                          {locale === "vi"
                            ? "Tự động báo cho người phụ trách khi Blocker hoàn thành"
                            : "Auto-notify assignee when a blocking task completes"}
                        </span>
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={wfConfig.notifyOnUnblock}
                          onChange={(e) =>
                            setWfConfig((p) => ({ ...p, notifyOnUnblock: e.target.checked }))
                          }
                          className="accent-indigo-600 w-4 h-4"
                        />
                      </label>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* TAB 2: Custom Statuses + 3 Workflow Presets */}
          {activeTab === "statuses" && (
            <div className="space-y-4">
              {canEdit && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                    {t.settings.presetsLabel}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {WORKFLOW_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setStatuses(preset.statuses.map((s) => ({ ...s })));
                          setMissingStatusMigrations([]);
                        }}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b] hover:border-indigo-400 text-left transition cursor-pointer"
                      >
                        <div className="text-xs font-semibold">
                          {locale === "vi" ? preset.nameVi : preset.nameEn}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5">
                          {locale === "vi" ? preset.descVi : preset.descEn}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {statuses.map((st, idx) => (
                  <div
                    key={`${st.id}-${idx}`}
                    className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#18181b]/70"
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
                      className="flex-1 min-w-[120px] rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-medium"
                    />
                    <CustomSelect
                      ariaLabel="Status color"
                      disabled={!canEdit}
                      value={st.color}
                      onChange={(v) =>
                        setStatuses((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, color: v as SchemaColorKey } : item
                          )
                        )
                      }
                      options={COLOR_OPTIONS}
                      searchable={false}
                      size="xs"
                      className="w-24 bg-white dark:bg-[#111114]"
                    />
                    <CustomSelect
                      ariaLabel="Status category"
                      disabled={!canEdit}
                      value={st.category}
                      onChange={(v) =>
                        setStatuses((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, category: v as StatusCategory } : item
                          )
                        )
                      }
                      options={CATEGORY_OPTIONS}
                      searchable={false}
                      size="xs"
                      className="w-36 bg-white dark:bg-[#111114]"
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
                        const num = e.target.value ? Number(e.target.value) : null;
                        setStatuses((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, wipLimit: num } : item
                          )
                        );
                      }}
                      className="w-14 text-center rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-1.5 py-1 text-xs"
                    />
                    {canEdit && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveStatus(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStatus(idx, 1)}
                          disabled={idx === statuses.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStatus(st.id)}
                          className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {canEdit && (
                <button
                  type="button"
                  onClick={addNewStatus}
                  className="px-3 py-1.5 rounded-lg border border-dashed border-indigo-400/70 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.settings.addStatus}
                </button>
              )}
            </div>
          )}

          {/* TAB 3: Custom Issue Types */}
          {activeTab === "types" && (
            <div className="space-y-3">
              {issueTypes.map((it, idx) => (
                <div
                  key={`${it.id}-${idx}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#18181b]/70 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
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
                      className="flex-1 min-w-[120px] rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-medium"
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
                              ? { ...item, shortLabel: e.target.value.toUpperCase() }
                              : item
                          )
                        )
                      }
                      className="w-16 text-center font-mono uppercase rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-2 py-1.5 text-xs"
                    />
                    <CustomSelect
                      ariaLabel="Issue type color"
                      disabled={!canEdit}
                      value={it.color}
                      onChange={(v) =>
                        setIssueTypes((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, color: v as SchemaColorKey } : item
                          )
                        )
                      }
                      options={COLOR_OPTIONS}
                      searchable={false}
                      size="xs"
                      className="w-24 bg-white dark:bg-[#111114]"
                    />
                    {canEdit && !it.isSystemEpic && (
                      <button
                        type="button"
                        onClick={() => removeIssueType(it.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
                    className="w-full rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-[11px]"
                  />
                </div>
              ))}

              {canEdit && (
                <button
                  type="button"
                  onClick={addNewIssueType}
                  className="px-3 py-1.5 rounded-lg border border-dashed border-indigo-400/70 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.settings.addIssueType}
                </button>
              )}
            </div>
          )}

          {/* Footer */}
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
                      {t.common.confirm}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-slate-400 cursor-pointer"
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-rose-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.common.delete}
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs text-slate-600 dark:text-zinc-400 cursor-pointer"
              >
                {t.common.close}
              </button>
              {(isAdmin || canEdit) && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 text-xs font-semibold cursor-pointer"
                >
                  {saving ? t.common.saving : t.common.save}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
