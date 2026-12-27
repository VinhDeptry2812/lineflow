"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { useI18n } from "@/components/providers/i18n-provider";

// Danh sách tài khoản Demo nhanh để trải nghiệm các vai trò phân quyền RBAC
const DEMO_ACCOUNTS = [
  {
    role: "Admin",
    desc: "Toàn quyền",
    email: "admin@lineflow.dev",
    color:
      "border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/80 dark:bg-indigo-500/10 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-500/20",
  },
  {
    role: "Member",
    desc: "Tạo & Sửa",
    email: "member@lineflow.dev",
    color:
      "border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-500/20",
  },
  {
    role: "Viewer",
    desc: "Chỉ xem",
    email: "viewer@lineflow.dev",
    color:
      "border-amber-200 dark:border-amber-500/35 bg-amber-50/80 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/20",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Xử lý đăng nhập bằng form hoặc nút Demo 1-click
  async function handleLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: loginEmail.trim(),
        password: loginPassword,
        redirect: false,
      });

      if (res?.error) {
        setError(
          "Email hoặc mật khẩu không chính xác (hoặc chưa khởi tạo dữ liệu mẫu)."
        );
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
    <AuthShell
      title={t.auth.loginTitle}
      subtitle={t.auth.loginSubtitle}
      footer={
        <>
          {t.auth.noAccount}{" "}
          <Link
            href="/register"
            className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
          >
            {t.auth.createAccountLink}
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        <SocialAuthButtons disabled={loading} />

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
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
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
                placeholder="you@example.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                {t.auth.password}
              </label>
              <Link
                href="/forgot-password"
                className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {t.auth.forgotPassword}
              </Link>
            </div>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 rounded-lg px-3 py-2"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/25 disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
          >
            {loading ? t.auth.signingIn : t.auth.signInBtn}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        {/* Cụm đăng nhập nhanh tài khoản Demo 1-click */}
        <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ShieldCheck
                className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400"
                aria-hidden="true"
              />
              {t.auth.demoQuickLogin}
            </span>
            <span className="font-mono text-[10px] opacity-80">Demo@123</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => handleLogin(acc.email, "Demo@123")}
                className={`flex flex-col items-start px-2.5 py-2 rounded-xl border text-left transition-colors tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer ${acc.color}`}
              >
                <span className="text-xs font-semibold leading-tight">
                  {acc.role}
                </span>
                <span className="text-[10px] opacity-80 mt-0.5">
                  {locale === "en"
                    ? acc.role === "Admin"
                      ? "Full Access"
                      : acc.role === "Member"
                      ? "Create & Edit"
                      : "Read-only"
                    : acc.desc}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
