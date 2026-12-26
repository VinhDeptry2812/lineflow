"use client";

import { useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Sparkles, User, Mail, Lock, ArrowRight } from "lucide-react";

gsap.registerPlugin(useGSAP);

export default function RegisterPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("invite");
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Hiệu ứng GSAP Timeline khi mở trang đăng ký
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".auth-stagger", {
          y: 16,
          autoAlpha: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility",
        });
      });
    },
    { scope: containerRef }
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
          name,
          email,
          password,
          inviteToken: inviteToken ?? undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể đăng ký");
        return;
      }

      // Tự động đăng nhập ngay sau khi đăng ký thành công
      await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      router.push("/");
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen flex items-center justify-center bg-biolum-canvas bg-hairline-grid text-emerald-50 p-4 relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[620px] h-56 rounded-full bg-gradient-to-r from-teal-500/25 via-emerald-500/20 to-cyan-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-400/50 to-transparent pointer-events-none"
      />

      <div className="w-full max-w-md space-y-6 relative z-10">
        <div className="text-center space-y-2 auth-stagger">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl btn-biolum-gradient mb-2">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-balance">
            Tạo tài khoản LineFlow AI
          </h1>
          <p className="text-sm text-teal-100/70 text-pretty">
            Hệ thống sẽ tự khởi tạo Workspace riêng cho bạn
          </p>
        </div>

        <div className="auth-stagger rounded-2xl border border-teal-500/20 border-t-teal-400/30 bg-[#0a1814]/85 glass-surface backdrop-blur-xl p-6 shadow-2xl">
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label
                htmlFor="register-name"
                className="block text-xs font-medium text-teal-100/75 mb-1.5"
              >
                Họ và tên
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-teal-400/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  placeholder="Nguyễn Văn A…"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#050b0a]/90 border border-teal-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 focus-visible:border-teal-400 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="block text-xs font-medium text-teal-100/75 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-teal-400/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  placeholder="you@example.com…"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#050b0a]/90 border border-teal-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 focus-visible:border-teal-400 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="register-password"
                className="block text-xs font-medium text-teal-100/75 mb-1.5"
              >
                Mật khẩu (tối thiểu 6 ký tự)
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-teal-400/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="register-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#050b0a]/90 border border-teal-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 focus-visible:border-teal-400 transition-colors"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                aria-live="polite"
                className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg btn-biolum-gradient disabled:opacity-50 text-sm font-medium flex items-center justify-center gap-2 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 cursor-pointer"
            >
              {loading ? "Đang tạo tài khoản…" : "Đăng ký & Bắt đầu"}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <p className="auth-stagger text-center text-xs text-teal-100/60">
          Đã có tài khoản?{" "}
          <Link href="/login" className="text-teal-400 hover:underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
