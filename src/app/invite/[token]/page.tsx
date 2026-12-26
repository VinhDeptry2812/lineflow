"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldAlert, Sparkles } from "lucide-react";

interface InviteInfo {
  id: string;
  role: string;
  workspace: { id: string; name: string; slug: string };
  invitedByName: string;
}

function AcceptInviteContent() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/invitations/${token}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Link mời không hợp lệ");
        } else {
          setInvite(data.invitation);
        }
      })
      .catch(() => setError("Không thể kiểm tra lời mời"))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleJoinNow() {
    setJoining(true);
    setError("");
    try {
      const res = await fetch(`/api/invitations/${token}`, { method: "POST" });
      if (res.status === 401) {
        router.push(`/register?invite=${encodeURIComponent(token)}`);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể tham gia Workspace");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-biolum-canvas bg-hairline-grid text-emerald-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-teal-500/25 bg-[#0a1814]/90 backdrop-blur-xl p-6 shadow-2xl space-y-5 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl btn-biolum-gradient mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>

        {loading ? (
          <p className="text-sm text-teal-100/70">Đang kiểm tra lời mời…</p>
        ) : error ? (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-rose-400 text-sm font-medium">
              <ShieldAlert className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs text-teal-400 hover:underline"
              >
                Về trang chủ <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : invite ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wider text-teal-400 font-semibold">
                Lời mời tham gia Workspace
              </p>
              <h1 className="text-xl font-semibold">{invite.workspace.name}</h1>
              <p className="text-xs text-teal-100/70">
                <strong>{invite.invitedByName}</strong> đã mời bạn tham gia với vai trò{" "}
                <span className="font-mono px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-300">
                  {invite.role}
                </span>
              </p>
            </div>

            <button
              type="button"
              disabled={joining}
              onClick={handleJoinNow}
              className="w-full py-2.5 rounded-xl btn-biolum-gradient text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {joining ? "Đang xử lý…" : "Tham gia Workspace ngay"}
            </button>

            <div className="flex items-center justify-center gap-4 text-xs text-zinc-400 pt-1">
              <Link
                href={`/register?invite=${encodeURIComponent(token)}`}
                className="text-teal-400 hover:underline"
              >
                Chưa có tài khoản? Đăng ký
              </Link>
              <span>•</span>
              <Link href="/login" className="text-teal-400 hover:underline">
                Đăng nhập
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Trang tiếp nhận lời mời tham gia Workspace qua đường dẫn token (bọc Suspense cho Next.js 16)
export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-biolum-canvas text-emerald-50 text-sm">
          Đang tải lời mời…
        </div>
      }
    >
      <AcceptInviteContent />
    </Suspense>
  );
}
