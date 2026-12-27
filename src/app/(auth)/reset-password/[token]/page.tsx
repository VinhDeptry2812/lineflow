"use client";

import { Suspense, use, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { evaluatePasswordStrength } from "@/lib/password-strength";

const STRENGTH_BAR_COLORS: Record<number, string> = {
  1: "bg-rose-500",
  2: "bg-amber-500",
  3: "bg-indigo-500",
  4: "bg-emerald-500",
};

// Nội dung form đặt lại mật khẩu mới (đọc params bên trong Suspense tương thích Next.js 16)
function ResetPasswordForm({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể đặt lại mật khẩu.");
        return;
      }
      setDone(true);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Đặt lại mật khẩu mới"
      subtitle="Nhập mật khẩu mới cho tài khoản LineFlow AI của bạn."
      footer={
        <>
          Quay lại{" "}
          <Link
            href="/login"
            className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
          >
            trang đăng nhập
          </Link>
        </>
      }
    >
      {done ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/25 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold">Đổi mật khẩu thành công!</div>
              <p className="mt-1">
                Mật khẩu mới đã được lưu. Bạn có thể đăng nhập bằng email và mật khẩu mới ngay bây giờ.
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center justify-center gap-2 tactile-press"
          >
            Đăng nhập ngay
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reset-password"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              Mật khẩu mới (tối thiểu 6 ký tự)
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {password.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-1 rounded-full ${
                        strength.score >= level
                          ? STRENGTH_BAR_COLORS[strength.score]
                          : "bg-slate-200 dark:bg-white/10"
                      }`}
                    />
                  ))}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Độ mạnh: <span className="font-medium">{strength.label}</span>
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="reset-confirm"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
            >
              Xác nhận mật khẩu mới
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="reset-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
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
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/25 disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 tactile-press cursor-pointer"
          >
            {loading ? "Đang cập nhật…" : "Cập nhật mật khẩu mới"}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </AuthShell>
  );
}

// Trang đặt lại mật khẩu mới từ liên kết token
export default function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-slate-500">
          Đang tải trang đặt lại mật khẩu…
        </div>
      }
    >
      <ResetPasswordForm params={params} />
    </Suspense>
  );
}
