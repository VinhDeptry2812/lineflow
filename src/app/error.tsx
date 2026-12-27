"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

// Trang bắt lỗi runtime toàn cục (Error Boundary) hỗ trợ song ngữ EN/VI
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    console.error("LineFlow AI runtime error:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold">{t.modals.errorTitle}</h1>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {t.modals.errorDesc}
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-[var(--text-muted)] pt-1">
              ID: {error.digest}
            </p>
          )}
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold tactile-press cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t.modals.retryBtn}
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/[0.06] transition"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            {t.modals.goHomeBtn}
          </Link>
        </div>
      </div>
    </div>
  );
}
