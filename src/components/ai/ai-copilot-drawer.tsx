"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { MOTION, shouldReduceMotion } from "@/lib/motion";
import {
  Bot,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { MarkdownText } from "@/components/ui/markdown-text";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils";

interface AiCopilotDrawerProps {
  open: boolean;
  projectId: string;
  projectName: string;
  canEdit: boolean;
  onClose: () => void;
  onTasksMutated: () => Promise<void>;
  onOpenTaskById: (taskId: string) => void;
}

interface PendingActionOutput {
  requiresConfirmation?: boolean;
  executed?: boolean;
  blocked?: boolean;
  error?: string;
  action?: "createTask" | "updateTaskStatus" | "assignTask";
  summary?: string;
  message?: string;
  assigneeName?: string | null;
  payload?: Record<string, unknown>;
  task?: {
    id: string;
    code: string;
    title: string;
    status: string;
    priority: string;
  };
}

interface ExecutedState {
  status: "idle" | "running" | "done" | "cancelled" | "error";
  message?: string;
  taskId?: string;
  taskCode?: string;
}

const MODE_STORAGE_KEY = "lineflow_copilot_require_confirm";

// Ngăn kéo AI Copilot trượt bên phải hỗ trợ Streaming, Tool Calling & Chế độ kép
export function AiCopilotDrawer({
  open,
  projectId,
  projectName,
  canEdit,
  onClose,
  onTasksMutated,
  onOpenTaskById,
}: AiCopilotDrawerProps) {
  const { showToast } = useToast();
  const { locale, t } = useI18n();
  const [input, setInput] = useState("");
  const [requireConfirmation, setRequireConfirmation] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return localStorage.getItem(MODE_STORAGE_KEY) !== "false";
    } catch {
      return true;
    }
  });
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [actionStates, setActionStates] = useState<Record<string, ExecutedState>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const drawerRootRef = useRef<HTMLDivElement | null>(null);
  const drawerPanelRef = useRef<HTMLDivElement | null>(null);
  const mutatedToolIdsRef = useRef<Set<string>>(new Set());
  const [rendered, setRendered] = useState(open);

  // Giữ Drawer mount trong quá trình chạy exit animation GSAP 2 chiều
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRendered(true);
    }
  }, [open]);

  useGSAP(
    () => {
      const root = drawerRootRef.current;
      const panel = drawerPanelRef.current;
      if (!rendered || !root || !panel) return;

      if (shouldReduceMotion()) {
        if (open) {
          gsap.set(root, { opacity: 1 });
          gsap.set(panel, { x: 0 });
        } else {
          setRendered(false);
        }
        return;
      }

      if (open) {
        gsap.fromTo(
          root,
          { opacity: 0 },
          { opacity: 1, duration: MOTION.fast, ease: MOTION.easeOut }
        );
        gsap.fromTo(
          panel,
          { x: "100%" },
          {
            x: 0,
            duration: MOTION.base,
            ease: MOTION.easeOut,
            clearProps: "transform",
          }
        );
      } else {
        gsap.to(root, { opacity: 0, duration: MOTION.fast, ease: MOTION.easeIn });
        gsap.to(panel, {
          x: "100%",
          duration: MOTION.fast,
          ease: MOTION.easeIn,
          onComplete: () => setRendered(false),
        });
      }
    },
    { scope: drawerRootRef, dependencies: [open, rendered] }
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai/copilot",
        body: () => ({
          projectId,
          requireConfirmation,
          locale,
        }),
      }),
    [projectId, requireConfirmation, locale]
  );

  const { messages, setMessages, sendMessage, status, error, stop } = useChat({
    id: `copilot-${projectId}`,
    transport,
  });

  const isBusy = status === "submitted" || status === "streaming";

  // Tải lịch sử hội thoại từ PostgreSQL mỗi khi mở ngăn kéo hoặc đổi dự án
  useEffect(() => {
    if (!open || !projectId) return;
    let cancelled = false;

    async function fetchHistory() {
      setLoadingHistory(true);
      try {
        const res = await fetch(
          `/api/ai/copilot/history?projectId=${encodeURIComponent(projectId)}`
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          messages?: Array<{ id: string; role: "user" | "assistant"; content: string }>;
        };
        if (cancelled) return;
        const restored: UIMessage[] = (data.messages ?? []).map((m) => ({
          id: m.id,
          role: m.role,
          parts: [{ type: "text", text: m.content }],
        }));
        setMessages(restored);
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    }

    void fetchHistory();
    return () => {
      cancelled = true;
    };
  }, [open, projectId, setMessages]);

  // Tự động đồng bộ lại Board khi AI tự động thực thi tool ghi dữ liệu
  useEffect(() => {
    let shouldRefresh = false;
    for (const msg of messages) {
      if (msg.role !== "assistant") continue;
      for (const part of msg.parts) {
        if (
          typeof part.type === "string" &&
          part.type.startsWith("tool-") &&
          "toolCallId" in part &&
          "state" in part &&
          part.state === "output-available" &&
          "output" in part
        ) {
          const out = part.output as PendingActionOutput | undefined;
          const callId = String(part.toolCallId);
          if (out?.executed && !mutatedToolIdsRef.current.has(callId)) {
            mutatedToolIdsRef.current.add(callId);
            shouldRefresh = true;
          }
        }
      }
    }
    if (shouldRefresh) {
      void onTasksMutated();
    }
  }, [messages, onTasksMutated]);

  // Cuộn xuống cuối mỗi khi có tin nhắn hoặc luồng chữ mới
  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, open, status]);

  // Đóng ngăn kéo bằng phím Escape
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  function handleToggleMode() {
    const next = !requireConfirmation;
    setRequireConfirmation(next);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, String(next));
    } catch {
      // Bỏ qua lỗi storage
    }
    showToast(
      next ? t.ai.askBeforeWrite : t.ai.autoExecute,
      "info"
    );
  }

  async function handleClearHistory() {
    setClearingHistory(true);
    try {
      const res = await fetch(
        `/api/ai/copilot/history?projectId=${encodeURIComponent(projectId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setMessages([]);
        setActionStates({});
        showToast(t.ai.clearChat, "success");
      }
    } finally {
      setClearingHistory(false);
    }
  }

  async function handleSendPrompt(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || isBusy) return;
    setInput("");
    await sendMessage({ text: trimmed });
  }

  // Thực thi Action Preview Card khi người dùng bấm "Xác nhận"
  async function handleConfirmAction(callId: string, output: PendingActionOutput) {
    if (!output.action || !output.payload) return;
    setActionStates((prev) => ({ ...prev, [callId]: { status: "running" } }));
    try {
      const res = await fetch("/api/ai/copilot/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          action: output.action,
          payload: output.payload,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        task?: { id: string; code: string };
      };
      if (!res.ok) {
        setActionStates((prev) => ({
          ...prev,
          [callId]: { status: "error", message: data.error ?? t.common.unknownError },
        }));
        showToast(data.error ?? t.common.unknownError, "error");
        return;
      }

      setActionStates((prev) => ({
        ...prev,
        [callId]: {
          status: "done",
          message: data.message ?? t.ai.executedBadge,
          taskId: data.task?.id,
          taskCode: data.task?.code,
        },
      }));
      showToast(data.message ?? t.ai.executedBadge, "success");
      await onTasksMutated();
    } catch {
      setActionStates((prev) => ({
        ...prev,
        [callId]: { status: "error", message: t.common.networkError },
      }));
    }
  }

  if (!rendered) return null;

  return (
    <div
      ref={drawerRootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-copilot-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={drawerPanelRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[440px] h-full flex flex-col bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 border-l border-slate-200 dark:border-white/10 shadow-2xl will-change-transform"
      >
        {/* Thanh tiêu đề Copilot */}
        <div className="px-4 py-3.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-[#141418]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/30 shrink-0">
              <Bot className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="ai-copilot-title"
                className="text-sm font-semibold tracking-[-0.01em] truncate"
              >
                {t.ai.copilotTitle}
              </h2>
              <p className="text-micro text-slate-500 dark:text-zinc-400 truncate">
                {projectName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleClearHistory}
              disabled={clearingHistory || messages.length === 0}
              title={t.ai.clearChat}
              aria-label={t.ai.clearChat}
              className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {clearingHistory ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
              className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Thanh chuyển chế độ kép (Hỏi xác nhận trước vs Tự động thực thi) */}
        <div className="px-4 py-2 border-b border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-[#111114] flex items-center justify-between gap-2 text-micro">
          <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
            {requireConfirmation ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
            )}
            {requireConfirmation ? t.ai.askBeforeWrite : t.ai.autoExecute}
          </span>

          {canEdit ? (
            <button
              type="button"
              onClick={handleToggleMode}
              className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-zinc-300 font-medium transition-colors cursor-pointer"
            >
              {requireConfirmation ? t.ai.switchToAuto : t.ai.switchToConfirm}
            </button>
          ) : (
            <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
              {t.nav.viewerMode}
            </span>
          )}
        </div>

        {/* Nội dung hội thoại */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4 overscroll-contain"
        >
          {loadingHistory ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-500 dark:text-zinc-400 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {t.common.loading}
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/70 dark:bg-indigo-500/10 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.ai.copilotTitle}
                </div>
                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                  {t.ai.placeholder}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-micro font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
                  {t.modals.commandGroupActions}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {t.ai.quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSendPrompt(q)}
                      className="text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b] hover:border-indigo-400/60 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10 text-xs text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={cn("flex flex-col gap-2", isUser ? "items-end" : "items-start")}
                >
                  {msg.parts.map((part, idx) => {
                    if (part.type === "text" && part.text.trim()) {
                      return (
                        <div
                          key={`${msg.id}-text-${idx}`}
                          className={cn(
                            "max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                            isUser
                              ? "bg-indigo-600 text-white rounded-br-sm"
                              : "bg-slate-100 dark:bg-[#18181f] text-slate-800 dark:text-zinc-100 border border-slate-200/80 dark:border-white/[0.08] rounded-bl-sm"
                          )}
                        >
                          {isUser ? (
                            <p className="whitespace-pre-wrap">{part.text}</p>
                          ) : (
                            <MarkdownText content={part.text} />
                          )}
                        </div>
                      );
                    }

                    // Render các Tool Invocation Part chuẩn AI SDK v6 (`tool-<toolName>`)
                    if (
                      typeof part.type === "string" &&
                      part.type.startsWith("tool-") &&
                      "toolCallId" in part &&
                      "state" in part
                    ) {
                      const callId = String(part.toolCallId);
                      const toolName = part.type.replace(/^tool-/, "");
                      const output =
                        part.state === "output-available" && "output" in part
                          ? (part.output as PendingActionOutput)
                          : undefined;

                      // Hiển thị trạng thái đang gọi tool đọc/ghi
                      if (part.state === "input-streaming" || part.state === "input-available") {
                        return (
                          <div
                            key={`${msg.id}-tool-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-micro text-slate-500 dark:text-zinc-400"
                          >
                            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                            <span className="font-mono">{toolName}</span>…
                          </div>
                        );
                      }

                      // Thẻ Action Preview chờ xác nhận (Human-in-the-loop)
                      if (output?.requiresConfirmation) {
                        const st = actionStates[callId] ?? { status: "idle" };
                        return (
                          <div
                            key={`${msg.id}-confirm-${idx}`}
                            className="w-full max-w-[92%] rounded-xl border border-indigo-300 dark:border-indigo-500/35 bg-indigo-50/70 dark:bg-indigo-500/10 p-3 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-micro font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                {t.ai.askBeforeWrite}
                              </span>
                            </div>
                            <p className="text-xs text-slate-800 dark:text-zinc-100 font-medium">
                              {output.summary}
                            </p>

                            {st.status === "idle" && (
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => void handleConfirmAction(callId, output)}
                                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  {t.ai.approveAction}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionStates((prev) => ({
                                      ...prev,
                                      [callId]: { status: "cancelled" },
                                    }))
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
                                >
                                  {t.ai.rejectAction}
                                </button>
                              </div>
                            )}

                            {st.status === "running" && (
                              <div className="text-xs text-indigo-600 dark:text-indigo-300 inline-flex items-center gap-1.5">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                {t.common.saving}
                              </div>
                            )}

                            {st.status === "done" && (
                              <div className="flex items-center justify-between gap-2 pt-1 text-xs text-emerald-700 dark:text-emerald-300">
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  {st.message}
                                </span>
                                {st.taskId && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenTaskById(st.taskId!)}
                                    className="inline-flex items-center gap-1 text-micro font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer shrink-0"
                                  >
                                    {st.taskCode}
                                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            )}

                            {st.status === "cancelled" && (
                              <p className="text-micro text-slate-500 dark:text-zinc-400 italic">
                                {t.ai.rejectedBadge}
                              </p>
                            )}

                            {st.status === "error" && (
                              <p className="text-micro text-rose-600 dark:text-rose-400">
                                {st.message}
                              </p>
                            )}
                          </div>
                        );
                      }

                      // Thẻ Action Result khi ở chế độ Tự động thực thi
                      if (output?.executed && output.task) {
                        const createdTask = output.task;
                        return (
                          <div
                            key={`${msg.id}-exec-${idx}`}
                            className="w-full max-w-[92%] rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-micro font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                {output.message}
                              </div>
                              <p className="text-micro text-slate-600 dark:text-zinc-400 truncate mt-0.5">
                                {createdTask.code} · {createdTask.status} · {createdTask.priority}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenTaskById(createdTask.id)}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111114] border border-emerald-200 dark:border-emerald-500/30 text-micro font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-500/20 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              {createdTask.code}
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      }
                    }

                    return null;
                  })}
                </div>
              );
            })
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {error.message}
            </div>
          )}
        </div>

        {/* Khung nhập tin nhắn */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSendPrompt(input);
          }}
          className="p-3 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#141418]"
        >
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendPrompt(input);
                }
              }}
              placeholder={t.ai.placeholder}
              aria-label={t.ai.copilotTitle}
              className="flex-1 resize-none rounded-xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
            {isBusy ? (
              <button
                type="button"
                onClick={() => void stop()}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {t.common.cancel}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label={t.ai.sendBtn}
                className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white shadow-sm shadow-indigo-600/25 shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-micro font-mono text-slate-400 dark:text-zinc-500 flex items-center justify-between">
            <span>Enter · Shift+Enter</span>
            <span>Alt+A</span>
          </p>
        </form>
      </div>
    </div>
  );
}
