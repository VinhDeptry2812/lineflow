"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

interface ProvidersStatus {
  google: boolean;
  github: boolean;
}

interface SocialAuthButtonsProps {
  disabled?: boolean;
  callbackUrl?: string;
}

// Cụm nút đăng nhập nhanh qua Google và GitHub có kiểm tra trạng thái cấu hình
export function SocialAuthButtons({
  disabled = false,
  callbackUrl = "/",
}: SocialAuthButtonsProps) {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState<ProvidersStatus | null>(null);
  const [loadingProvider, setLoadingProvider] = useState<
    "google" | "github" | null
  >(null);
  const [oauthErrorCode, setOauthErrorCode] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("error") ?? "";
  });
  const [manualNotice, setManualNotice] = useState<string>("");

  const notice =
    manualNotice ||
    (oauthErrorCode === "AccessDenied"
      ? t.auth.oauthCancelled
      : oauthErrorCode === "OAuthAccountNotLinked"
      ? locale === "vi"
        ? "Email này đã tồn tại bằng phương thức đăng nhập khác. Hãy đăng nhập bằng mật khẩu."
        : "This email is already linked with another sign-in method. Please sign in with your password."
      : oauthErrorCode
      ? t.auth.oauthFailed
      : "");

  // Reset trạng thái loading khi người dùng bấm nút Back từ trang Google/GitHub (BFCache)
  useEffect(() => {
    const resetLoading = () => setLoadingProvider(null);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setLoadingProvider(null);
      }
    };

    window.addEventListener("pageshow", resetLoading);
    window.addEventListener("focus", resetLoading);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pageshow", resetLoading);
      window.removeEventListener("focus", resetLoading);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/providers-status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProvidersStatus | null) => {
        if (mounted && data) setStatus(data);
      })
      .catch(() => {
        if (mounted) setStatus({ google: false, github: false });
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function handleOAuth(provider: "google" | "github") {
    setOauthErrorCode("");
    setManualNotice("");
    const isConfigured = status ? status[provider] : false;
    if (!isConfigured) {
      const envName =
        provider === "google"
          ? "AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET"
          : "AUTH_GITHUB_ID / AUTH_GITHUB_SECRET";
      setManualNotice(
        locale === "vi"
          ? `Đăng nhập ${provider === "google" ? "Google" : "GitHub"} chưa được kích hoạt trên máy chủ (cần thêm ${envName}).`
          : `${provider === "google" ? "Google" : "GitHub"} sign-in is not configured on this server (missing ${envName}).`
      );
      return;
    }

    setLoadingProvider(provider);
    try {
      await signIn(provider, { callbackUrl });
    } catch {
      setManualNotice(t.auth.oauthFailed);
      setLoadingProvider(null);
    }
  }

  const googleReady = status?.google ?? false;
  const githubReady = status?.github ?? false;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={disabled || loadingProvider !== null}
          onClick={() => handleOAuth("google")}
          title={
            googleReady
              ? t.auth.continueWithGoogle
              : "AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET"
          }
          className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer ${
            googleReady
              ? "border-slate-200 dark:border-white/15 bg-white dark:bg-[#18181b] text-slate-800 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-white/[0.06]"
              : "border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#141418] text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.04]"
          }`}
        >
          {loadingProvider === "google" ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.05 1.15-3.11 0-5.75-2.1-6.69-4.93H1.3v3.11A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.31 14.29A7.2 7.2 0 0 1 4.93 12c0-.79.14-1.56.38-2.29V6.6H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.4l4.01-3.11Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0 7.31 0 3.25 2.69 1.3 6.6l4.01 3.11C6.25 6.88 8.89 4.78 12 4.78Z"
              />
            </svg>
          )}
          <span>Google</span>
        </button>

        <button
          type="button"
          disabled={disabled || loadingProvider !== null}
          onClick={() => handleOAuth("github")}
          title={
            githubReady
              ? t.auth.continueWithGitHub
              : "AUTH_GITHUB_ID / AUTH_GITHUB_SECRET"
          }
          className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer ${
            githubReady
              ? "border-slate-200 dark:border-white/15 bg-white dark:bg-[#18181b] text-slate-800 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-white/[0.06]"
              : "border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#141418] text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.04]"
          }`}
        >
          {loadingProvider === "github" ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <svg
              className="w-4 h-4 shrink-0 fill-current"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.42.36.79 1.07.79 2.16 0 1.56-.01 2.82-.01 3.2 0 .31.21.67.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
            </svg>
          )}
          <span>GitHub</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 rounded-lg px-3 py-2"
        >
          {notice}
        </div>
      )}

      <div className="relative flex items-center py-0.5">
        <div className="flex-1 border-t border-slate-200 dark:border-white/[0.08]" />
        <span className="px-2.5 text-[11px] text-slate-400 dark:text-zinc-500">
          {t.auth.orWithEmail}
        </span>
        <div className="flex-1 border-t border-slate-200 dark:border-white/[0.08]" />
      </div>
    </div>
  );
}
