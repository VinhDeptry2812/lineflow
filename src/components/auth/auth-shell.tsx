"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  CheckCircle2,
  Kanban,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { syncThemeFromStorage, toggleAppTheme } from "@/lib/theme";

gsap.registerPlugin(useGSAP);

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

// Bố cục Split-Screen 2 cột chuẩn SaaS dùng chung cho Đăng nhập và Đăng ký
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Đồng bộ giao diện Light/Dark đã lưu từ localStorage sau khi mount
  useEffect(() => {
    syncThemeFromStorage();
  }, []);

  // Hiệu ứng xuất hiện mượt mà bằng GSAP (tôn trọng prefers-reduced-motion)
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".auth-stagger", {
          y: 14,
          autoAlpha: 0,
          duration: 0.42,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility",
        });
      });
    },
    { scope: containerRef }
  );

  function handleToggleTheme() {
    toggleAppTheme();
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-app-canvas text-slate-900 dark:text-zinc-50 transition-colors"
    >
      {/* Cột trái: Brand Showcase & Mini Kanban Preview (chỉ hiển thị đầy đủ trên màn hình lớn) */}
      <aside className="hidden lg:flex lg:col-span-6 relative overflow-hidden flex-col justify-between p-10 xl:p-14 border-r border-slate-200/80 dark:border-white/[0.08] bg-gradient-to-br from-slate-100 via-indigo-50/70 to-white dark:from-[#0b0c12] dark:via-[#101223] dark:to-[#09090b]">
        {/* Họa tiết lưới tinh tế tương thích cả nền sáng và nền tối */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-hairline-grid opacity-70 dark:opacity-50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-500/15 dark:bg-indigo-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-violet-500/15 dark:bg-emerald-500/10 blur-3xl"
        />

        {/* Thương hiệu */}
        <div className="relative z-10 flex items-center gap-3 auth-stagger">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <span className="text-base font-bold tracking-[-0.02em] text-slate-900 dark:text-white block">
              LineFlow AI
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              Agile Workspace &amp; AI Delivery
            </span>
          </div>
        </div>

        {/* Nội dung chính + Thẻ mô phỏng Mini Kanban */}
        <div className="relative z-10 space-y-7 my-auto py-8">
          <div className="space-y-3 max-w-lg auth-stagger">
            <h2 className="text-3xl xl:text-4xl font-bold tracking-[-0.03em] leading-tight text-slate-900 dark:text-white text-balance">
              Điều phối Sprint sắc nét, bứt tốc cùng AI.
            </h2>
            <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed text-pretty">
              Quản lý Kanban, Backlog, Lịch hạn chót và phân tách công việc tự động bằng AI trên một không gian làm việc gọn gàng, tốc độ cao.
            </p>
          </div>

          {/* Thẻ Live Preview Mini Kanban + AI */}
          <div className="auth-stagger rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#111116]/90 backdrop-blur-md p-4 shadow-xl shadow-indigo-950/5 dark:shadow-black/40 max-w-lg">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/80 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                  SPRINT 4
                </span>
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                  Core Platform Release
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Wand2 className="w-3 h-3" aria-hidden="true" />
                AI Ready
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#18181f] border border-slate-200/80 dark:border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                  <span>ĐANG THỰC HIỆN</span>
                  <span className="font-mono">2</span>
                </div>
                <div className="rounded-lg p-2 bg-white dark:bg-[#111114] border border-slate-200/80 dark:border-white/[0.08] shadow-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                      LF-24
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold">
                      Khẩn cấp
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-800 dark:text-zinc-200 leading-snug">
                    Tối ưu Server Preload &amp; Đồng bộ URL
                  </p>
                </div>
              </div>

              <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#18181f] border border-slate-200/80 dark:border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                  <span>HOÀN THÀNH</span>
                  <span className="font-mono">5</span>
                </div>
                <div className="rounded-lg p-2 bg-white dark:bg-[#111114] border border-slate-200/80 dark:border-white/[0.08] shadow-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                      LF-19
                    </span>
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 line-through leading-snug">
                    Phân quyền RBAC &amp; Mời thành viên
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 3 điểm nhấn sản phẩm */}
          <div className="grid grid-cols-3 gap-3 max-w-lg auth-stagger">
            <div className="rounded-xl p-3 bg-white/75 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08]">
              <Wand2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mb-1.5" aria-hidden="true" />
              <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                AI Breakdown
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Chia nhỏ đề bài thành task chỉ với 1 chạm
              </p>
            </div>
            <div className="rounded-xl p-3 bg-white/75 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08]">
              <Kanban className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mb-1.5" aria-hidden="true" />
              <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                Agile &amp; Calendar
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Kanban, Backlog, List, Lịch &amp; Biểu đồ
              </p>
            </div>
            <div className="rounded-xl p-3 bg-white/75 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08]">
              <ShieldCheck className="w-4 h-4 text-violet-600 dark:text-violet-400 mb-1.5" aria-hidden="true" />
              <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                Chuẩn RBAC
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Kiểm soát chặt vai trò Admin / Member / Viewer
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500 dark:text-zinc-500 auth-stagger">
          LineFlow AI © 2026 — Thiết kế tối ưu cho đội ngũ phát triển sản phẩm.
        </p>
      </aside>

      {/* Cột phải: Form đăng nhập / đăng ký + Nút chuyển Sáng/Tối */}
      <main className="lg:col-span-6 flex flex-col min-h-screen relative bg-white dark:bg-[#09090b]">
        {/* Thanh đầu trang chứa Logo nhỏ cho mobile và nút đổi Theme */}
        <div className="flex items-center justify-between px-5 sm:px-8 pt-5">
          <div className="flex lg:hidden items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/30">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold tracking-[-0.02em] text-slate-900 dark:text-white">
              LineFlow AI
            </span>
          </div>
          <div className="hidden lg:block" />

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Chuyển đổi giao diện Sáng / Tối"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141418] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <span className="hidden dark:inline-flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              <span>Chế độ Sáng</span>
            </span>
            <span className="inline-flex dark:hidden items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
              <span>Chế độ Tối</span>
            </span>
          </button>
        </div>

        {/* Khung Form căn giữa */}
        <div className="flex-1 flex items-center justify-center p-5 sm:p-8">
          <div className="w-full max-w-md space-y-6">
            <div className="space-y-1.5 auth-stagger">
              <h1 className="text-2xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white text-balance">
                {title}
              </h1>
              <p className="text-sm text-slate-500 dark:text-zinc-400 text-pretty">
                {subtitle}
              </p>
            </div>

            <div className="auth-stagger rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-2xl">
              {children}
            </div>

            <div className="auth-stagger text-center text-xs text-slate-500 dark:text-zinc-400">
              {footer}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
