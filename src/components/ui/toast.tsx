"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { syncThemeFromStorage } from "@/lib/theme";
import { useI18n } from "@/components/providers/i18n-provider";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// Provider quản lý thông báo Toast toàn ứng dụng
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Đồng bộ giao diện Sáng / Tối từ localStorage cho toàn ứng dụng
  useEffect(() => {
    syncThemeFromStorage();
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3500);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label={t.common.systemNotification}
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-xl modal-surface",
              toast.type === "success" &&
                "border-emerald-300 dark:border-emerald-500/30 bg-white/95 dark:bg-[#111114]/95 text-emerald-700 dark:text-emerald-300",
              toast.type === "error" &&
                "border-rose-300 dark:border-rose-500/30 bg-white/95 dark:bg-[#111114]/95 text-rose-700 dark:text-rose-300",
              toast.type === "info" &&
                "border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#111114]/95 text-slate-700 dark:text-zinc-200"
            )}
          >
            {toast.type === "success" && (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            )}
            {toast.type === "error" && (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            )}
            {toast.type === "info" && (
              <Info className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            )}
            <span className="flex-1 text-pretty">{toast.message}</span>
            <button
              type="button"
              aria-label={t.common.closeNotification}
              onClick={() => dismissToast(toast.id)}
              className="p-1 rounded-md text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 tactile-press cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// Hook sử dụng Toast trong các component con
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
    };
  }
  return ctx;
}
