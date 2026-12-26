"use client";

import { useEffect, useState } from "react";
import { Lock, User, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";

interface ProfileModalProps {
  open: boolean;
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  onClose: () => void;
  onUpdated: (updated: { name: string; avatarUrl: string | null }) => void;
}

// Modal cài đặt hồ sơ cá nhân & đổi mật khẩu
export function ProfileModal(props: ProfileModalProps) {
  if (!props.open) return null;
  return (
    <ProfileModalContent
      key={`${props.user.id}-${props.user.name ?? ""}-${props.user.image ?? ""}`}
      {...props}
    />
  );
}

// Nội dung form hồ sơ cá nhân
function ProfileModalContent({
  user,
  onClose,
  onUpdated,
}: ProfileModalProps) {
  const { showToast } = useToast();
  const [name, setName] = useState(user.name ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user.image ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          avatarUrl: avatarUrl.trim() || null,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể cập nhật hồ sơ", "error");
        return;
      }
      showToast("Đã cập nhật hồ sơ cá nhân", "success");
      onUpdated({
        name: data.user.name,
        avatarUrl: data.user.avatarUrl ?? null,
      });
      onClose();
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 id="profile-modal-title" className="text-sm font-semibold tracking-[-0.01em]">
              Hồ sơ cá nhân
            </h3>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại hồ sơ"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center gap-3 pb-2">
            <img
              src={
                avatarUrl ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                  name || "User"
                )}`
              }
              alt={name || "Avatar"}
              width={44}
              height={44}
              loading="lazy"
              decoding="async"
              className="w-11 h-11 rounded-full bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 object-cover"
            />
            <div className="min-w-0">
              <div className="text-sm font-medium truncate">{name || "Người dùng"}</div>
              <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                {user.email}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="profile-name" className="block text-xs text-slate-600 dark:text-zinc-400 mb-1">
              Họ và tên
            </label>
            <input
              id="profile-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          <div>
            <label htmlFor="profile-avatar" className="block text-xs text-zinc-400 mb-1">
              Link ảnh đại diện (tùy chọn)
            </label>
            <input
              id="profile-avatar"
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://example.com/avatar.png…"
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300">
              <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span>Đổi mật khẩu (bỏ trống nếu giữ nguyên)</span>
            </div>
            <input
              type="password"
              aria-label="Mật khẩu hiện tại"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Mật khẩu hiện tại…"
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
            <input
              type="password"
              aria-label="Mật khẩu mới"
              autoComplete="new-password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mật khẩu mới (tối thiểu 6 ký tự)…"
              className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 text-xs font-semibold tactile-press cursor-pointer"
            >
              {saving ? "Đang lưu…" : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
