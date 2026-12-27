"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import {
  PRIORITY_META,
  STORY_POINTS_OPTIONS,
  SprintItem,
  TaskPriorityType,
} from "@/types/app";
import { CustomSelect } from "@/components/ui/custom-select";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";

interface GeneratedTaskDraft {
  title: string;
  description: string;
  priority: TaskPriorityType;
  storyPoints: number;
  labels: string[];
  subtasks: string[];
  selected: boolean;
}

interface AiTaskGeneratorModalProps {
  open: boolean;
  projectId: string;
  projectName: string;
  sprints?: SprintItem[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}

const PRIORITY_OPTIONS = (
  ["URGENT", "HIGH", "MEDIUM", "LOW"] as TaskPriorityType[]
).map((p) => ({
  value: p,
  label: PRIORITY_META[p].label,
  dotClass:
    p === "URGENT"
      ? "bg-rose-500"
      : p === "HIGH"
      ? "bg-amber-500"
      : p === "MEDIUM"
      ? "bg-indigo-500"
      : "bg-slate-400",
}));

const STORY_POINT_SELECT_OPTIONS = STORY_POINTS_OPTIONS.map((sp) => ({
  value: String(sp),
  label: `${sp} SP`,
}));

// Hộp thoại AI chia nhỏ mô tả tính năng thành danh sách Task & Subtasks (có sửa trực tiếp & chọn Sprint đích)
export function AiTaskGeneratorModal({
  open,
  projectId,
  projectName,
  sprints = [],
  onClose,
  onCreated,
}: AiTaskGeneratorModalProps) {
  const { t, locale, getPriorityLabel } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<GeneratedTaskDraft[]>([]);
  const [targetSprintId, setTargetSprintId] = useState<string>("");
  const [error, setError] = useState("");

  const localizedPriorityOptions = useMemo(
    () =>
      PRIORITY_OPTIONS.map((p) => ({
        ...p,
        label: getPriorityLabel(p.value),
      })),
    [getPriorityLabel]
  );

  const sprintOptions = useMemo(
    () => [
      { value: "", label: t.common.backlog },
      ...sprints.map((sp) => ({
        value: sp.id,
        label: sp.name,
        badge: sp.status,
      })),
    ],
    [sprints, t.common.backlog]
  );

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, projectName, projectId, locale }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t.common.unknownError);
        return;
      }
      setSource(data.source);
      setDrafts(
        (data.tasks ?? []).map(
          (t: Omit<GeneratedTaskDraft, "selected" | "storyPoints"> & { storyPoints?: number }) => ({
            ...t,
            storyPoints: t.storyPoints ?? 3,
            selected: true,
          })
        )
      );
    } catch {
      setError(t.common.networkError);
    } finally {
      setLoading(false);
    }
  }

  function updateDraft(idx: number, patch: Partial<GeneratedTaskDraft>) {
    setDrafts((prev) =>
      prev.map((d, i) => (i === idx ? { ...d, ...patch } : d))
    );
  }

  async function handleImportSelected() {
    const selected = drafts.filter((d) => d.selected && d.title.trim());
    if (selected.length === 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          tasks: selected.map((d) => ({
            title: d.title.trim(),
            description: d.description.trim(),
            priority: d.priority,
            storyPoints: d.storyPoints,
            sprintId: targetSprintId || null,
            labels: d.labels,
            subtasks: d.subtasks,
            status: "TODO",
          })),
        }),
      });
      if (res.ok) {
        await onCreated();
        setPrompt("");
        setDrafts([]);
        setTargetSprintId("");
        onClose();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08] sticky top-0 bg-white/95 dark:bg-[#111114]/95 glass-surface backdrop-blur-md z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="ai-modal-title" className="text-sm font-semibold tracking-[-0.01em]">
                {t.ai.generator.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {t.ai.generator.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <form onSubmit={handleGenerate} className="space-y-3">
            <textarea
              aria-label={t.ai.generator.title}
              rows={3}
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t.ai.generator.promptPlaceholder}
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 p-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500"
            />
            {error && (
              <p role="alert" aria-live="polite" className="text-xs text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/25 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-2 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    {t.ai.generator.generating}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.ai.generator.generateBtn}
                  </>
                )}
              </button>
            </div>
          </form>

          {drafts.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
                <span>
                  {drafts.length} {t.common.tasks}
                </span>
                {source === "demo-fallback" && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                    Demo Fallback
                  </span>
                )}
              </div>

              {/* Chọn Sprint đích cho toàn bộ task vừa sinh */}
              {sprints.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-zinc-300 shrink-0">
                    {t.task.sprintLabel}:
                  </span>
                  <CustomSelect
                    ariaLabel={t.task.sprintLabel}
                    value={targetSprintId}
                    onChange={setTargetSprintId}
                    options={sprintOptions}
                    size="xs"
                    className="w-64"
                  />
                </div>
              )}

              <div className="space-y-2.5">
                {drafts.map((item, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "rounded-xl border p-3.5 transition",
                      item.selected
                        ? "border-indigo-500/60 bg-indigo-50/50 dark:bg-indigo-500/10"
                        : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#18181b]/60 opacity-60"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        aria-label={t.ai.generator.selectAll}
                        onClick={() => updateDraft(idx, { selected: !item.selected })}
                        className={cn(
                          "mt-1 w-4 h-4 rounded flex items-center justify-center border shrink-0 cursor-pointer",
                          item.selected
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-slate-300 dark:border-zinc-600"
                        )}
                      >
                        {item.selected && <Check className="w-3 h-3" aria-hidden="true" />}
                      </button>

                      <div className="flex-1 space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) => updateDraft(idx, { title: e.target.value })}
                            aria-label={`${t.task.titleLabel} ${idx + 1}`}
                            className="flex-1 min-w-[200px] bg-white dark:bg-[#141418] border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                          />
                          <CustomSelect
                            ariaLabel={t.task.priorityLabel}
                            value={item.priority}
                            onChange={(val) =>
                              updateDraft(idx, { priority: val as TaskPriorityType })
                            }
                            options={localizedPriorityOptions}
                            searchable={false}
                            size="xs"
                            className="w-28"
                          />
                          <CustomSelect
                            ariaLabel={t.task.storyPointsLabel}
                            value={String(item.storyPoints)}
                            onChange={(val) =>
                              updateDraft(idx, { storyPoints: Number(val) })
                            }
                            options={STORY_POINT_SELECT_OPTIONS}
                            searchable={false}
                            size="xs"
                            className="w-20"
                          />
                        </div>

                        <textarea
                          rows={2}
                          value={item.description}
                          onChange={(e) => updateDraft(idx, { description: e.target.value })}
                          aria-label={`${t.task.descLabel} ${idx + 1}`}
                          className="w-full bg-white dark:bg-[#141418] border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-600 dark:text-zinc-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                        />

                        {item.subtasks.length > 0 && (
                          <ul className="text-[11px] text-slate-500 dark:text-zinc-400 list-disc pl-4 space-y-0.5">
                            {item.subtasks.map((st, sIdx) => (
                              <li key={sIdx}>{st}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={saving || drafts.every((d) => !d.selected)}
                  onClick={handleImportSelected}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                >
                  {saving
                    ? t.ai.generator.creating
                    : `${t.ai.generator.createSelected} (${drafts.filter((d) => d.selected).length})`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
