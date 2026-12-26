"use client";

import { useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Sparkles, Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";

gsap.registerPlugin(useGSAP);

// Danh sách tài khoản Demo nhanh để nhà tuyển dụng trải nghiệm các vai trò phân quyền
const DEMO_ACCOUNTS = [
  {
    label: "Admin (Toàn quyền)",
    email: "admin@lineflow.dev",
    badge: "ADMIN",
    color: "border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20",
  },
  {
    label: "Member (Tạo/Sửa)",
    email: "member@lineflow.dev",
    badge: "MEMBER",
    color: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20",
  },
  {
    label: "Viewer (Chỉ xem)",
    email: "viewer@lineflow.dev",
    badge: "VIEWER",
    color: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Hiệu ứng GSAP Timeline khi vào trang đăng nhập (tôn trọng prefers-reduced-motion)
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out", duration: 0.45 } });
        tl.from(".auth-stagger", {
          y: 16,
          autoAlpha: 0,
          stagger: 0.08,
          clearProps: "transform,opacity,visibility",
        });
      });
    },
    { scope: containerRef }
  );

  // Xử lý đăng nhập bằng form hoặc nút Demo 1-click
  async function handleLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: loginEmail,
        password: loginPassword,
        redirect: false,
      });

      if (res?.error) {
        setError("Email hoặc mật khẩu không chính xác (hoặc chưa seed dữ liệu mẫu).");
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Đã có lỗi xảy ra khi đăng nhập.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen flex items-center justify-center bg-app-canvas bg-hairline-grid text-slate-900 dark:text-zinc-50 p-4 relative overflow-hidden"
    >
      {/* Vầng sáng Precision Indigo phía trên */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[620px] h-56 rounded-full bg-gradient-to-r from-indigo-500/20 via-violet-500/15 to-emerald-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent pointer-events-none"
      />

      <div className="w-full max-w-md space-y-6 relative z-10">
        <div className="text-center space-y-2 auth-stagger">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 mb-2">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-balance">
            LineFlow AI
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 text-pretty">
            Hệ thống quản lý dự án &amp; công việc thông minh
          </p>
        </div>

        {/* Khung đăng nhập chính */}
        <div className="auth-stagger rounded-2xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#111114]/95 glass-surface backdrop-blur-md p-6 shadow-2xl space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com…"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                aria-live="polite"
                className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/25 disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
            >
              {loading ? "Đang đăng nhập…" : "Đăng nhập"}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          {/* Nút đăng nhập Demo 1-click */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.08] space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
              <span>Đăng nhập nhanh tài khoản Demo (mật khẩu: Demo@123)</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleLogin(acc.email, "Demo@123")}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer ${acc.color}`}
                >
                  <span>{acc.label}</span>
                  <span className="font-mono text-[10px] opacity-80">{acc.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="auth-stagger text-center text-xs text-slate-500 dark:text-zinc-400">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
            Đăng ký tài khoản mới
          </Link>
        </p>
      </div>
    </div>
  );
}
