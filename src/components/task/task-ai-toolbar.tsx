"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Gauge,
  ListChecks,
  Loader2,
  MessageSquareText,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  IssueTypeValue,
  PRIORITY_META,
  TaskPriorityType,
} from "@/types/app";
import { MarkdownText } from "@/components/ui/markdown-text";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";

interface SimilarTaskItem {
  id: string;
  code: string;
  title: string;
  status: string;
  similarity: number;
}

interface TaskAiToolbarProps {
  taskId: string;
  title: string;
  description: string;
  type: IssueTypeValue;
  commentCount: number;
  canEdit: boolean;
  onApplyDescription: (markdown: string) => void;
  onAddSubtasks: (titles: string[]) => Promise<void>;
  onApplyEstimate: (data: {
    storyPoints: number;
    priority: TaskPriorityType;
    labels: string[];
  }) => void;
}

type AssistMode =
  | "improve_description"
  | "generate_subtasks"
  | "summarize_comments"
  | "estimate_and_triage";

// Thanh công cụ 4 tính năng In-context AI tích hợp trực tiếp trong Task Detail Modal
export function TaskAiToolbar({
  taskId,
  title,
  description,
  type,
  commentCount,
  canEdit,
  onApplyDescription,
  onAddSubtasks,
  onApplyEstimate,
}: TaskAiToolbarProps) {
  const { showToast } = useToast();
  const { t, locale, getPriorityLabel } = useI18n();
  const [loadingMode, setLoadingMode] = useState<AssistMode | null>(null);
  const [source, setSource] = useState<string | null>(null);

  // Kết quả cho từng chế độ
  const [descDraft, setDescDraft] = useState<string | null>(null);
  const [subtaskDrafts, setSubtaskDrafts] = useState<
    Array<{ title: string; selected: boolean }>
  >([]);
  const [addingSubtasks, setAddingSubtasks] = useState(false);

  const [commentSummary, setCommentSummary] = useState<{
    decisions: string[];
    openQuestions: string[];
    nextSteps: string[];
  } | null>(null);

  const [estimateResult, setEstimateResult] = useState<{
    storyPoints: number;
    priority: TaskPriorityType;
    labels: string[];
    rationale: string;
    similarTasks: SimilarTaskItem[];
  } | null>(null);

  async function runAssist(mode: AssistMode) {
    setLoadingMode(mode);
    setSource(null);
    try {
      const res = await fetch("/api/ai/task-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId,
          mode,
          title,
          description,
          type,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }

      setSource(data.source ?? null);
      if (mode === "improve_description") {
        setDescDraft(data.markdown ?? "");
      } else if (mode === "generate_subtasks") {
        setSubtaskDrafts(
          ((data.subtasks as string[]) ?? []).map((st) => ({
            title: st,
            selected: true,
          }))
        );
      } else if (mode === "summarize_comments") {
        setCommentSummary({
          decisions: data.decisions ?? [],
          openQuestions: data.openQuestions ?? [],
          nextSteps: data.nextSteps ?? [],
        });
      } else if (mode === "estimate_and_triage") {
        setEstimateResult({
          storyPoints: data.storyPoints ?? 3,
          priority: (data.priority as TaskPriorityType) ?? "MEDIUM",
          labels: data.labels ?? [],
          rationale: data.rationale ?? "",
          similarTasks: data.similarTasks ?? [],
        });
      }
    } catch {
      showToast(t.common.networkError, "error");
    } finally {
      setLoadingMode(null);
    }
  }

  async function handleConfirmAddSubtasks() {
    const selected = subtaskDrafts.filter((s) => s.selected).map((s) => s.title);
    if (selected.length === 0) return;
    setAddingSubtasks(true);
    try {
      await onAddSubtasks(selected);
      setSubtaskDrafts([]);
      showToast(
        locale === "vi"
          ? `Đã thêm ${selected.length} subtask vào công việc`
          : `Added ${selected.length} subtasks`,
        "success"
      );
    } finally {
      setAddingSubtasks(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Hàng nút kích hoạt nhanh 4 công cụ AI */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-indigo-200/70 dark:border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-500/[0.06]">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 px-1.5">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {t.task.aiToolbar.title}:
        </span>

        {canEdit && (
          <button
            type="button"
            disabled={loadingMode !== null}
            onClick={() => void runAssist("improve_description")}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 hover:border-indigo-400 text-[11px] font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loadingMode === "improve_description" ? (
              <Loader2 className="w-3 h-3 animate-spin text-indigo-500" aria-hidden="true" />
            ) : (
              <Wand2 className="w-3 h-3 text-indigo-500" aria-hidden="true" />
            )}
            {t.task.aiToolbar.improveDesc}
          </button>
        )}

        {canEdit && (
          <button
            type="button"
            disabled={loadingMode !== null}
            onClick={() => void runAssist("generate_subtasks")}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 hover:border-indigo-400 text-[11px] font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loadingMode === "generate_subtasks" ? (
              <Loader2 className="w-3 h-3 animate-spin text-emerald-500" aria-hidden="true" />
            ) : (
              <ListChecks className="w-3 h-3 text-emerald-500" aria-hidden="true" />
            )}
            {t.task.aiToolbar.breakdownSubtasks}
          </button>
        )}

        <button
          type="button"
          disabled={loadingMode !== null}
          onClick={() => void runAssist("estimate_and_triage")}
          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 hover:border-indigo-400 text-[11px] font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {loadingMode === "estimate_and_triage" ? (
            <Loader2 className="w-3 h-3 animate-spin text-amber-500" aria-hidden="true" />
          ) : (
            <Gauge className="w-3 h-3 text-amber-500" aria-hidden="true" />
          )}
          {locale === "vi" ? "Ước lượng & Kiểm tra trùng" : "Estimate & Triage"}
        </button>

        {commentCount >= 1 && (
          <button
            type="button"
            disabled={loadingMode !== null}
            onClick={() => void runAssist("summarize_comments")}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 hover:border-indigo-400 text-[11px] font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loadingMode === "summarize_comments" ? (
              <Loader2 className="w-3 h-3 animate-spin text-violet-500" aria-hidden="true" />
            ) : (
              <MessageSquareText className="w-3 h-3 text-violet-500" aria-hidden="true" />
            )}
            {locale === "vi" ? `Tóm tắt thảo luận (${commentCount})` : `Summarize (${commentCount})`}
          </button>
        )}

        {source === "demo-fallback" && (
          <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
            Demo Fallback
          </span>
        )}
      </div>

      {/* 1. Xem trước bản mô tả User Story + AC */}
      {descDraft !== null && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-white dark:bg-[#16161c] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              {t.task.aiToolbar.improveDesc}
            </span>
            <button
              type="button"
              onClick={() => setDescDraft(null)}
              aria-label={t.common.close}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="max-h-52 overflow-y-auto rounded-lg bg-slate-50 dark:bg-[#111114] p-3 border border-slate-200/80 dark:border-white/[0.06] text-xs">
            <MarkdownText content={descDraft} />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDescDraft(null)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyDescription(descDraft);
                setDescDraft(null);
                showToast(t.task.updatedToast, "success");
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              {t.task.aiToolbar.applyResult}
            </button>
          </div>
        </div>
      )}

      {/* 2. Danh sách Subtasks gợi ý */}
      {subtaskDrafts.length > 0 && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-[#16161c] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {t.task.aiToolbar.breakdownSubtasks}
            </span>
            <button
              type="button"
              onClick={() => setSubtaskDrafts([])}
              aria-label={t.common.close}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-1.5">
            {subtaskDrafts.map((st, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setSubtaskDrafts((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, selected: !item.selected } : item
                    )
                  )
                }
                className={cn(
                  "w-full text-left flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer",
                  st.selected
                    ? "border-emerald-400/60 bg-emerald-50/60 dark:bg-emerald-500/10 text-slate-900 dark:text-zinc-100"
                    : "border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-zinc-400 opacity-65"
                )}
              >
                <span
                  className={cn(
                    "w-4 h-4 rounded flex items-center justify-center border shrink-0",
                    st.selected
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "border-slate-300 dark:border-zinc-600"
                  )}
                >
                  {st.selected && <Check className="w-3 h-3" aria-hidden="true" />}
                </span>
                <span>{st.title}</span>
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={addingSubtasks || subtaskDrafts.every((s) => !s.selected)}
              onClick={() => void handleConfirmAddSubtasks()}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {addingSubtasks && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
              {t.common.add} ({subtaskDrafts.filter((s) => s.selected).length})
            </button>
          </div>
        </div>
      )}

      {/* 3. Gợi ý Ước lượng & Cảnh báo công việc trùng lặp */}
      {estimateResult && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-white dark:bg-[#16161c] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {locale === "vi" ? "AI Ước lượng & Phân loại" : "AI Estimate & Triage"}
            </span>
            <button
              type="button"
              onClick={() => setEstimateResult(null)}
              aria-label={t.common.close}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200 dark:border-indigo-500/30">
              {estimateResult.storyPoints} Story Points
            </span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-md border text-[11px] font-medium",
                PRIORITY_META[estimateResult.priority].badgeClass
              )}
            >
              {t.task.priorityLabel}: {getPriorityLabel(estimateResult.priority)}
            </span>
            {estimateResult.labels.map((lb) => (
              <span
                key={lb}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300 text-[11px]"
              >
                #{lb}
              </span>
            ))}
          </div>

          <p className="text-xs text-slate-600 dark:text-zinc-400">
            {estimateResult.rationale}
          </p>

          {estimateResult.similarTasks.length > 0 && (
            <div className="rounded-lg border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/80 dark:bg-amber-500/10 p-2.5 space-y-1">
              <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {locale === "vi"
                  ? "Phát hiện công việc tương tự trong dự án:"
                  : "Similar tasks detected in this project:"}
              </div>
              <ul className="text-[11px] text-amber-900/90 dark:text-amber-100/90 space-y-0.5 pl-5 list-disc">
                {estimateResult.similarTasks.map((st) => (
                  <li key={st.id}>
                    <span className="font-mono font-semibold">{st.code}</span> — {st.title} (
                    {st.similarity}%)
                  </li>
                ))}
              </ul>
            </div>
          )}

          {canEdit && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onApplyEstimate({
                    storyPoints: estimateResult.storyPoints,
                    priority: estimateResult.priority,
                    labels: estimateResult.labels,
                  });
                  setEstimateResult(null);
                  showToast(t.task.updatedToast, "success");
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
              >
                {t.common.apply}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. Tóm tắt chuỗi bình luận */}
      {commentSummary && (
        <div className="rounded-xl border border-violet-200 dark:border-violet-500/30 bg-white dark:bg-[#16161c] p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-violet-700 dark:text-violet-300">
              {locale === "vi" ? "Tóm tắt chuỗi thảo luận" : "Discussion Summary"}
            </span>
            <button
              type="button"
              onClick={() => setCommentSummary(null)}
              aria-label={t.common.close}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {commentSummary.decisions.length > 0 && (
            <div>
              <p className="font-semibold text-slate-700 dark:text-zinc-200">
                {locale === "vi" ? "Quyết định chính:" : "Key decisions:"}
              </p>
              <ul className="list-disc pl-4 text-slate-600 dark:text-zinc-400 space-y-0.5">
                {commentSummary.decisions.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          {commentSummary.openQuestions.length > 0 && (
            <div>
              <p className="font-semibold text-slate-700 dark:text-zinc-200">
                {locale === "vi" ? "Điểm còn mở:" : "Open questions:"}
              </p>
              <ul className="list-disc pl-4 text-slate-600 dark:text-zinc-400 space-y-0.5">
                {commentSummary.openQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          )}
          {commentSummary.nextSteps.length > 0 && (
            <div>
              <p className="font-semibold text-slate-700 dark:text-zinc-200">
                {locale === "vi" ? "Hành động tiếp theo:" : "Next steps:"}
              </p>
              <ul className="list-disc pl-4 text-slate-600 dark:text-zinc-400 space-y-0.5">
                {commentSummary.nextSteps.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
