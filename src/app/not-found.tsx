"use client";

import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

// Trang 404 khi truy cập đường dẫn không tồn tại (hỗ trợ song ngữ EN/VI)
export default function NotFound() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-mono font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            404
          </p>
          <h1 className="text-lg font-semibold">{t.modals.notFoundTitle}</h1>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {t.modals.notFoundDesc}
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold tactile-press"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            {t.modals.goHomeBtn}
          </Link>
        </div>
      </div>
    </div>
  );
}
