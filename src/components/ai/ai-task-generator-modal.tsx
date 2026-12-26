"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { PRIORITY_META, TaskPriorityType } from "@/types/app";
import { cn } from "@/lib/utils";

interface GeneratedTaskDraft {
  title: string;
  description: string;
  priority: TaskPriorityType;
  labels: string[];
  subtasks: string[];
  selected: boolean;
}

interface AiTaskGeneratorModalProps {
  open: boolean;
  projectId: string;
  projectName: string;
  onClose: () => void;
  onCreated: () => Promise<void>;
}

// Hộp thoại AI chia nhỏ mô tả tính năng thành danh sách Task & Subtasks
export function AiTaskGeneratorModal({
  open,
  projectId,
  projectName,
  onClose,
  onCreated,
}: AiTaskGeneratorModalProps) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<GeneratedTaskDraft[]>([]);
  const [error, setError] = useState("");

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
        body: JSON.stringify({ prompt, projectName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể phân tích yêu cầu");
        return;
      }
      setSource(data.source);
      setDrafts(
        (data.tasks ?? []).map((t: Omit<GeneratedTaskDraft, "selected">) => ({
          ...t,
          selected: true,
        }))
      );
    } catch {
      setError("Lỗi kết nối tới AI service");
    } finally {
      setLoading(false);
    }
  }

  async function handleImportSelected() {
    const selected = drafts.filter((d) => d.selected);
    if (selected.length === 0) return;

    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          tasks: selected.map((d) => ({
            title: d.title,
            description: d.description,
            priority: d.priority,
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
                AI Chia nhỏ Công việc
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Nhập ý tưởng hoặc ghi chú họp để AI tự động tách thành các Task
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại AI"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <form onSubmit={handleGenerate} className="space-y-3">
            <textarea
              aria-label="Mô tả tính năng cần AI chia nhỏ"
              rows={3}
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ví dụ: Xây dựng tính năng thanh toán giỏ hàng với mã giảm giá, kiểm tra tồn kho và gửi email xác nhận đơn hàng…"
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
                    Đang phân tích…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Phân tích & Đề xuất Task
                  </>
                )}
              </button>
            </div>
          </form>

          {drafts.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                <span>
                  Đã đề xuất {drafts.length} công việc (tick để chọn thêm vào Board)
                </span>
                {source === "demo-fallback" && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                    Chế độ Demo Fallback
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {drafts.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() =>
                      setDrafts((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, selected: !d.selected } : d
                        )
                      )
                    }
                    className={cn(
                      "rounded-xl border p-3.5 cursor-pointer transition",
                      item.selected
                        ? "border-indigo-500/60 bg-indigo-50/70 dark:bg-indigo-500/10"
                        : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#18181b]/60 opacity-60"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0",
                          item.selected
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-slate-300 dark:border-zinc-600"
                        )}
                      >
                        {item.selected && <Check className="w-3 h-3" />}
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-medium text-slate-900 dark:text-zinc-100">
                            {item.title}
                          </h4>
                          <span
                            className={cn(
                              "text-[10px] px-2 py-0.5 rounded-full border shrink-0",
                              PRIORITY_META[item.priority].badgeClass
                            )}
                          >
                            {PRIORITY_META[item.priority].label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-zinc-400">
                          {item.description}
                        </p>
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
                    ? "Đang lưu vào Board..."
                    : `Thêm ${drafts.filter((d) => d.selected).length} task vào Board`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
