"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Lightbulb,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { GUIDE_CONTENT } from "@/lib/guide-content";
import { useI18n } from "@/components/providers/i18n-provider";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { toggleAppTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

// Chuẩn hóa chuỗi bỏ dấu tiếng Việt để tìm kiếm nhanh nhạy hơn
function normalizeText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase();
}

// Giao diện trang Hướng dẫn sử dụng tích hợp (Sticky TOC, tìm kiếm nhanh, song ngữ EN/VI, Light/Dark)
export function GuideClient() {
  const { locale } = useI18n();
  const data = GUIDE_CONTENT[locale];

  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string>(data.sections[0]?.id ?? "quick-start");
  const [openFaqKey, setOpenFaqKey] = useState<string | null>("shortcuts-faq-0");

  // Lọc các chương theo từ khóa tìm kiếm (hỗ trợ cả có dấu và không dấu)
  const filteredSections = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return data.sections;
    return data.sections.filter((sec) => {
      const haystack = normalizeText(
        [
          sec.badge,
          sec.title,
          sec.summary,
          ...sec.keywords,
          ...(sec.steps?.map((s) => `${s.title} ${s.detail}`) ?? []),
          ...(sec.highlights?.map((h) => `${h.label} ${h.desc}`) ?? []),
          ...(sec.table?.rows.flat() ?? []),
          ...(sec.faqs?.map((f) => `${f.q} ${f.a}`) ?? []),
          sec.tip ?? "",
        ].join(" ")
      );
      return haystack.includes(q);
    });
  }, [data.sections, query]);

  // Tự động highlight mục đang đọc trên Sticky TOC bằng IntersectionObserver
  useEffect(() => {
    if (typeof window === "undefined" || filteredSections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-84px 0px -65% 0px", threshold: 0.05 }
    );

    for (const sec of filteredSections) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [filteredSections]);

  function handleJumpTo(id: string) {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="min-h-screen bg-app-canvas text-slate-900 dark:text-zinc-100">
      {/* Header dính trên cùng */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#09090b]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-semibold text-sm tracking-[-0.015em] text-slate-900 dark:text-zinc-50 hover:opacity-85 transition"
            >
              <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white inline-flex items-center justify-center shadow-sm shadow-indigo-600/25">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="truncate">LineFlow AI</span>
            </Link>
            <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25">
              {data.chaptersCountLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => toggleAppTheme()}
              aria-label="Toggle theme"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Sun className="w-4 h-4 hidden dark:block" aria-hidden="true" />
              <Moon className="w-4 h-4 block dark:hidden" aria-hidden="true" />
            </button>
            <Link
              href="/"
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{data.backToWorkspace}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Ô tìm kiếm nhanh */}
      <section className="border-b border-slate-200/80 dark:border-white/[0.08] bg-white/60 dark:bg-[#111114]/60">
        <div className="max-w-6xl mx-auto px-4 py-8 lg:py-10 space-y-4">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Documentation</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-[-0.025em] text-slate-900 dark:text-zinc-50">
              {data.heroTitle}
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
              {data.heroSubtitle}
            </p>
          </div>

          <div className="relative max-w-xl">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={data.searchPlaceholder}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 shadow-2xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Nội dung chính: Cột trái Sticky TOC + Cột phải 8 chương chi tiết */}
      <div className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sticky Table of Contents */}
        <aside className="lg:col-span-3">
          <div className="lg:sticky lg:top-20 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500 px-2">
              {data.tocTitle}
            </div>
            <nav aria-label={data.tocTitle} className="space-y-0.5">
              {filteredSections.map((sec) => {
                const isActive = activeId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleJumpTo(sec.id)}
                    className={cn(
                      "w-full text-left px-2.5 py-2 rounded-lg text-xs transition flex items-start gap-2 cursor-pointer",
                      isActive
                        ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold"
                        : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-zinc-100"
                    )}
                  >
                    <span className="font-mono text-[10px] opacity-70 shrink-0 mt-0.5">
                      {sec.badge.replace(/\D+/g, "").padStart(2, "0")}
                    </span>
                    <span className="leading-snug">{sec.title}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Cột nội dung các chương */}
        <main className="lg:col-span-9 space-y-6">
          {filteredSections.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] p-10 text-center text-sm text-slate-500 dark:text-zinc-400">
              {data.noSearchResults}
            </div>
          ) : (
            filteredSections.map((sec) => (
              <article
                key={sec.id}
                id={sec.id}
                className="scroll-mt-20 rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-5 lg:p-6 shadow-2xs space-y-4"
              >
                <div className="space-y-1">
                  <span className="inline-block font-mono text-[10.5px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/25">
                    {sec.badge}
                  </span>
                  <h2 className="text-lg font-bold tracking-[-0.02em] text-slate-900 dark:text-zinc-50">
                    {sec.title}
                  </h2>
                  <p className="text-[13px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                    {sec.summary}
                  </p>
                </div>

                {/* Các bước đánh số */}
                {sec.steps && sec.steps.length > 0 && (
                  <ol className="space-y-2.5">
                    {sec.steps.map((step, idx) => (
                      <li
                        key={step.title}
                        className="flex gap-3 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#18181b]/60 p-3.5"
                      >
                        <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="space-y-0.5 min-w-0">
                          <h3 className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                            {step.title}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                            {step.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}

                {/* Danh sách điểm nổi bật dạng lưới 2 cột */}
                {sec.highlights && sec.highlights.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {sec.highlights.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#18181b]/60 p-3.5 space-y-1"
                      >
                        <h3 className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                          {item.label}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bảng thông tin (Ma trận RBAC, 8 Views, Phím tắt) */}
                {sec.table && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-[#18181b] border-b border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-zinc-300">
                          {sec.table.headers.map((h) => (
                            <th key={h} className="py-2.5 px-3 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                        {sec.table.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={cn(
                                  "py-2.5 px-3 align-top leading-relaxed",
                                  cIdx === 0
                                    ? "font-mono font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap"
                                    : "text-slate-600 dark:text-zinc-300"
                                )}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Hộp Mẹo / Lưu ý */}
                {sec.tip && (
                  <div className="rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/[0.08] px-3.5 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                    <Lightbulb
                      className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p>{sec.tip}</p>
                  </div>
                )}

                {/* Câu hỏi thường gặp (FAQ đóng/mở) */}
                {sec.faqs && sec.faqs.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {sec.faqs.map((faq, idx) => {
                      const key = `${sec.id}-${idx}`;
                      const isOpen = openFaqKey === key;
                      return (
                        <div
                          key={key}
                          className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setOpenFaqKey(isOpen ? null : key)}
                            className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#18181b]/60 hover:bg-slate-100/80 dark:hover:bg-[#18181b] text-xs font-semibold text-slate-800 dark:text-zinc-100 cursor-pointer"
                          >
                            <span>{faq.q}</span>
                            <ChevronDown
                              className={cn(
                                "w-4 h-4 text-slate-400 shrink-0 transition-transform",
                                isOpen && "rotate-180"
                              )}
                              aria-hidden="true"
                            />
                          </button>
                          {isOpen && (
                            <div className="px-4 py-3 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed bg-white dark:bg-[#111114] border-t border-slate-200/70 dark:border-white/[0.06]">
                              {faq.a}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            ))
          )}
        </main>
      </div>
    </div>
  );
}
