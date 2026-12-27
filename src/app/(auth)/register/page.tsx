"use client";

import { Suspense, useMemo, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { evaluatePasswordStrength } from "@/lib/password-strength";
import { useI18n } from "@/components/providers/i18n-provider";

const STRENGTH_BAR_COLORS: Record<number, string> = {
  1: "bg-rose-500",
  2: "bg-amber-500",
  3: "bg-indigo-500",
  4: "bg-emerald-500",
};

const STRENGTH_TEXT_COLORS: Record<number, string> = {
  0: "text-slate-500 dark:text-zinc-400",
  1: "text-rose-600 dark:text-rose-400",
  2: "text-amber-600 dark:text-amber-400",
  3: "text-indigo-600 dark:text-indigo-400",
  4: "text-emerald-600 dark:text-emerald-400",
};

function RegisterFormContent() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("invite");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          inviteToken: inviteToken ?? undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t.auth.registerError);
        return;
      }

      // Tự động đăng nhập ngay sau khi đăng ký thành công
      await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });
      router.push("/");
      router.refresh();
    } catch {
      setError(t.common.networkError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t.auth.registerTitle}
      subtitle={
        inviteToken
          ? t.auth.registerInviteSubtitle
          : t.auth.registerSubtitle
      }
      footer={
        <>
          {t.auth.haveAccount}{" "}
          <Link
            href="/login"
            className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
          >
            {t.auth.backToLogin}
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <SocialAuthButtons disabled={loading} />
        <form onSubmit={handleRegister} className="space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
          >
            {t.auth.fullName}
          </label>
          <div className="relative">
            <User
              className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.auth.fullNamePlaceholder}
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 transition-colors"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-email"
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
              id="register-email"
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
          <label
            htmlFor="register-password"
            className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5"
          >
            {t.auth.password} ({t.auth.passwordPlaceholder})
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Thanh đo độ mạnh mật khẩu 4 cấp độ */}
          <div className="mt-2 space-y-1">
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((level) => (
                <div
                  key={level}
                  className={`h-1 rounded-full transition-colors ${
                    strength.score >= level
                      ? STRENGTH_BAR_COLORS[strength.score]
                      : "bg-slate-200 dark:bg-white/10"
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className={`font-medium ${STRENGTH_TEXT_COLORS[strength.score]}`}>
                {locale === "vi" ? "Độ mạnh:" : "Strength:"}{" "}
                {strength.score === 1
                  ? t.auth.passwordStrength.weak
                  : strength.score === 2
                  ? t.auth.passwordStrength.fair
                  : strength.score === 3
                  ? t.auth.passwordStrength.good
                  : strength.score === 4
                  ? t.auth.passwordStrength.strong
                  : "—"}
              </span>
              <span className="text-slate-500 dark:text-zinc-400 truncate max-w-[240px]">
                {locale === "vi" ? strength.hint : t.auth.passwordStrength.minLength}
              </span>
            </div>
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
          {loading ? t.auth.signingUp : t.auth.signUpBtn}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
        </form>
      </div>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-app-canvas text-slate-500 dark:text-zinc-400 text-sm">
          Loading…
        </div>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
