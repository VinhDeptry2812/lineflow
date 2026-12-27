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
import { useI18n } from "@/components/providers/i18n-provider";
import { LanguageSwitcher } from "@/components/ui/language-switcher";

gsap.registerPlugin(useGSAP);

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

// Bố cục Split-Screen 2 cột chuẩn SaaS: Cột trái sống động bằng GSAP, cột phải Form tĩnh gọn gàng
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const showcaseRef = useRef<HTMLElement>(null);
  const previewCardRef = useRef<HTMLDivElement>(null);
  const orbParallaxRef = useRef<HTMLDivElement>(null);
  const { t } = useI18n();

  // Đồng bộ giao diện Light/Dark đã lưu từ localStorage sau khi mount
  useEffect(() => {
    syncThemeFromStorage();
  }, []);

  // Hiệu ứng động GSAP 60fps chỉ áp dụng cho cột trái (tôn trọng prefers-reduced-motion)
  useGSAP(
    (_, contextSafe) => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // 1. Hiệu ứng xuất hiện nhẹ cho các khối bên cột trái
        gsap.from(".auth-left-stagger", {
          y: 16,
          autoAlpha: 0,
          duration: 0.48,
          stagger: 0.07,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility",
        });

        // 2. Ambient Aurora Orbs trôi chậm (chỉ dùng GPU transform/opacity)
        gsap.to(".auth-orb-1", {
          x: 28,
          y: 22,
          scale: 1.08,
          duration: 7.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
        gsap.to(".auth-orb-2", {
          x: -24,
          y: -26,
          scale: 1.1,
          duration: 9,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
        gsap.to(".auth-orb-3", {
          x: 18,
          y: -18,
          opacity: 0.7,
          duration: 6.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });

        // 3. Kịch bản Mini Kanban Live Simulation Loop (thẻ LF-24 hoàn thành & tiến độ Sprint tăng)
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.4 });
        tl.to(".kanban-demo-card", {
          y: -4,
          scale: 1.02,
          boxShadow: "0 10px 24px -8px rgba(99, 102, 241, 0.35)",
          duration: 0.45,
          ease: "power2.out",
        })
          .to(
            ".kanban-ai-pill",
            {
              scale: 1.08,
              duration: 0.28,
              yoyo: true,
              repeat: 1,
              ease: "sine.inOut",
            },
            "<"
          )
          .to(".kanban-demo-card", {
            x: 10,
            opacity: 0.92,
            duration: 0.55,
            ease: "power2.inOut",
          })
          .to(
            ".kanban-demo-done-badge",
            {
              scale: 1,
              autoAlpha: 1,
              duration: 0.3,
              ease: "back.out(1.7)",
            },
            "-=0.15"
          )
          .to(
            ".kanban-progress-fill",
            {
              scaleX: 0.86,
              duration: 0.7,
              ease: "power3.out",
            },
            "<"
          )
          .to({}, { duration: 2.1 })
          .to(".kanban-demo-done-badge", {
            scale: 0.7,
            autoAlpha: 0,
            duration: 0.25,
          })
          .to(
            ".kanban-demo-card",
            {
              x: 0,
              y: 0,
              scale: 1,
              opacity: 1,
              boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
              duration: 0.55,
              ease: "power2.inOut",
            },
            "<"
          )
          .to(
            ".kanban-progress-fill",
            {
              scaleX: 0.68,
              duration: 0.55,
              ease: "power2.inOut",
            },
            "<"
          );

        // 4. 3D Tilt & Parallax tinh tế theo con trỏ chuột trên cột trái (gsap.quickTo)
        const asideEl = showcaseRef.current;
        const cardEl = previewCardRef.current;
        const orbEl = orbParallaxRef.current;
        if (!asideEl || !cardEl || !contextSafe) return;

        const rotateXTo = gsap.quickTo(cardEl, "rotationX", {
          duration: 0.5,
          ease: "power3.out",
        });
        const rotateYTo = gsap.quickTo(cardEl, "rotationY", {
          duration: 0.5,
          ease: "power3.out",
        });
        const orbXTo = orbEl
          ? gsap.quickTo(orbEl, "x", { duration: 0.7, ease: "power3.out" })
          : null;
        const orbYTo = orbEl
          ? gsap.quickTo(orbEl, "y", { duration: 0.7, ease: "power3.out" })
          : null;

        gsap.set(cardEl, { transformPerspective: 900, transformStyle: "preserve-3d" });

        const handlePointerMove = contextSafe((e: MouseEvent) => {
          const rect = asideEl.getBoundingClientRect();
          const nx = (e.clientX - rect.left) / rect.width - 0.5; // -0.5 .. 0.5
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          rotateYTo(nx * 7);
          rotateXTo(-ny * 7);
          orbXTo?.(-nx * 24);
          orbYTo?.(-ny * 24);
        });

        const handlePointerLeave = contextSafe(() => {
          rotateXTo(0);
          rotateYTo(0);
          orbXTo?.(0);
          orbYTo?.(0);
        });

        asideEl.addEventListener("mousemove", handlePointerMove);
        asideEl.addEventListener("mouseleave", handlePointerLeave);

        return () => {
          asideEl.removeEventListener("mousemove", handlePointerMove);
          asideEl.removeEventListener("mouseleave", handlePointerLeave);
        };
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
      {/* Cột trái: Brand Showcase & Mini Kanban Preview sống động */}
      <aside
        ref={showcaseRef}
        className="hidden lg:flex lg:col-span-6 relative overflow-hidden flex-col justify-between p-10 xl:p-14 border-r border-slate-200/80 dark:border-white/[0.08] bg-gradient-to-br from-slate-100 via-indigo-50/70 to-white dark:from-[#0b0c12] dark:via-[#101223] dark:to-[#09090b]"
      >
        {/* Họa tiết lưới tinh tế tương thích cả nền sáng và nền tối */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-hairline-grid opacity-70 dark:opacity-50"
        />

        {/* Lớp Ambient Aurora Orbs có parallax */}
        <div
          ref={orbParallaxRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <div className="auth-orb-1 will-change-transform absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-500/18 dark:bg-indigo-500/24 blur-3xl" />
          <div className="auth-orb-2 will-change-transform absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-violet-500/18 dark:bg-emerald-500/15 blur-3xl" />
          <div className="auth-orb-3 will-change-transform absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full bg-sky-400/12 dark:bg-indigo-400/12 blur-3xl" />
        </div>

        {/* Thương hiệu */}
        <div className="relative z-10 flex items-center gap-3 auth-left-stagger">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <span className="text-base font-bold tracking-[-0.02em] text-slate-900 dark:text-white block">
              LineFlow AI
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              {t.auth.brandSubtitle}
            </span>
          </div>
        </div>

        {/* Nội dung chính + Thẻ mô phỏng Mini Kanban 3D Tilt */}
        <div className="relative z-10 space-y-7 my-auto py-8">
          <div className="space-y-3 max-w-lg auth-left-stagger">
            <h2 className="text-3xl xl:text-4xl font-bold tracking-[-0.03em] leading-tight text-slate-900 dark:text-white text-balance">
              {t.auth.heroTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed text-pretty">
              {t.auth.heroDesc}
            </p>
          </div>

          {/* Thẻ Live Preview Mini Kanban + AI */}
          <div
            ref={previewCardRef}
            className="auth-left-stagger will-change-transform rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#111116]/90 backdrop-blur-md p-4 shadow-xl shadow-indigo-950/5 dark:shadow-black/40 max-w-lg"
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/80 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                  SPRINT 4
                </span>
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                  Core Platform Release
                </span>
              </div>
              <span className="kanban-ai-pill inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Wand2 className="w-3 h-3" aria-hidden="true" />
                AI Ready
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#18181f] border border-slate-200/80 dark:border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                  <span>{t.auth.inProgressCol}</span>
                  <span className="font-mono">2</span>
                </div>
                <div className="kanban-demo-card will-change-transform rounded-lg p-2 bg-white dark:bg-[#111114] border border-indigo-200/80 dark:border-indigo-500/25 shadow-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                      LF-24
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="kanban-demo-done-badge opacity-0 scale-75 inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold">
                        <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                        {t.auth.doneBadge}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold">
                        {t.auth.urgentBadge}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] font-medium text-slate-800 dark:text-zinc-200 leading-snug">
                    {t.auth.demoTask1}
                  </p>
                </div>
              </div>

              <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#18181f] border border-slate-200/80 dark:border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                  <span>{t.auth.doneCol}</span>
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
                    {t.auth.demoTask2}
                  </p>
                </div>
              </div>
            </div>

            {/* Thanh tiến độ Sprint đồng bộ với vòng lặp Mini Kanban */}
            <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06]">
              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-zinc-400 mb-1.5">
                <span>{t.auth.sprintProgress}</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400">
                  Live Sync
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                <div
                  className="kanban-progress-fill h-full w-full origin-left rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500"
                  style={{ transform: "scaleX(0.68)" }}
                />
              </div>
            </div>
          </div>

          {/* 3 điểm nhấn sản phẩm */}
          <div className="grid grid-cols-3 gap-3 max-w-lg auth-left-stagger">
            <div className="rounded-xl p-3 bg-white/75 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] hover:-translate-y-0.5 hover:border-indigo-400/50 transition-all duration-200">
              <Wand2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mb-1.5" aria-hidden="true" />
              <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                {t.auth.feature1Title}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {t.auth.feature1Desc}
              </p>
            </div>
            <div className="rounded-xl p-3 bg-white/75 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] hover:-translate-y-0.5 hover:border-emerald-400/50 transition-all duration-200">
              <Kanban className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mb-1.5" aria-hidden="true" />
              <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                {t.auth.feature2Title}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {t.auth.feature2Desc}
              </p>
            </div>
            <div className="rounded-xl p-3 bg-white/75 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] hover:-translate-y-0.5 hover:border-violet-400/50 transition-all duration-200">
              <ShieldCheck className="w-4 h-4 text-violet-600 dark:text-violet-400 mb-1.5" aria-hidden="true" />
              <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                {t.auth.feature3Title}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {t.auth.feature3Desc}
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500 dark:text-zinc-500 auth-left-stagger">
          {t.auth.copyright}
        </p>
      </aside>

      {/* Cột phải: Form đăng nhập / đăng ký giữ hoàn toàn tĩnh để tập trung nhập liệu */}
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

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle Light / Dark theme"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141418] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              <span className="hidden dark:inline-flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                <span>{t.common.lightMode}</span>
              </span>
              <span className="inline-flex dark:hidden items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                <span>{t.common.darkMode}</span>
              </span>
            </button>
          </div>
        </div>

        {/* Khung Form căn giữa (tĩnh, không rung lắc) */}
        <div className="flex-1 flex items-center justify-center p-5 sm:p-8">
          <div className="w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white text-balance">
                {title}
              </h1>
              <p className="text-sm text-slate-500 dark:text-zinc-400 text-pretty">
                {subtitle}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] p-6 shadow-sm dark:shadow-2xl">
              {children}
            </div>

            <p className="text-center text-xs text-slate-500 dark:text-zinc-400">
              {footer}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
