"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils";

// Nút chuyển nhanh ngôn ngữ EN ⇄ VI dùng chung cho AuthShell và Workspace
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={cn(
        "inline-flex items-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141418] p-0.5 text-[11px] font-semibold",
        className
      )}
    >
      <Languages
        className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 ml-1.5 mr-1 shrink-0"
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={cn(
          "px-2 py-1 rounded-md transition-colors cursor-pointer",
          locale === "en"
            ? "bg-indigo-600 text-white shadow-xs"
            : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale("vi")}
        className={cn(
          "px-2 py-1 rounded-md transition-colors cursor-pointer",
          locale === "vi"
            ? "bg-indigo-600 text-white shadow-xs"
            : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
        )}
      >
        VI
      </button>
    </div>
  );
}
