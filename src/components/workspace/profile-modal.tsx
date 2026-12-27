"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Briefcase,
  CheckCircle2,
  Clock,
  Link2,
  Loader2,
  Lock,
  Sliders,
  Upload,
  User,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";
import { toggleAppTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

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

type ProfileTab = "work" | "prefs" | "security";

const TIMEZONE_OPTIONS = [
  { value: "Asia/Ho_Chi_Minh", label: "Asia/Ho_Chi_Minh (GMT+7)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (GMT+8)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (GMT+9)" },
  { value: "UTC", label: "UTC (GMT+0)" },
  { value: "Europe/London", label: "Europe/London (GMT+0/+1)" },
  { value: "America/New_York", label: "America/New_York (EST)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PST)" },
];

// Modal Work Profile 3 Tab: Hồ sơ công việc + KPI · Tùy chọn & Thông báo · Bảo mật & Liên kết
export function ProfileModal(props: ProfileModalProps) {
  if (!props.open) return null;
  return (
    <ProfileModalContent
      key={`${props.user.id}-${props.user.name ?? ""}-${props.user.image ?? ""}`}
      {...props}
    />
  );
}

function ProfileModalContent({ user, onClose, onUpdated }: ProfileModalProps) {
  const { showToast } = useToast();
  const { locale, setLocale, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("work");

  const [name, setName] = useState(user.name ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user.image ?? "");
  const [jobTitle, setJobTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [bio, setBio] = useState("");
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");

  const [notifyAssigned, setNotifyAssigned] = useState(true);
  const [notifyMention, setNotifyMention] = useState(true);
  const [notifyStatus, setNotifyStatus] = useState(true);

  const [stats, setStats] = useState({
    openTasksCount: 0,
    completedTasksCount: 0,
    totalLoggedHours: 0,
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [hasPassword, setHasPassword] = useState(true);
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        const u = data.user;
        setHasPassword(Boolean(u.hasPassword));
        setLinkedProviders(u.linkedProviders ?? []);
        if (u.avatarUrl) setAvatarUrl(u.avatarUrl);
        setJobTitle(u.jobTitle ?? "");
        setDepartment(u.department ?? "");
        setBio(u.bio ?? "");
        if (u.timezone) setTimezone(u.timezone);
        if (u.preferences) {
          setNotifyAssigned(Boolean(u.preferences.notifyOnAssigned));
          setNotifyMention(Boolean(u.preferences.notifyOnMention));
          setNotifyStatus(Boolean(u.preferences.notifyOnStatusChanged));
        }
        if (u.stats) setStats(u.stats);
      })
      .catch(() => {});

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Failed to upload avatar", "error");
        return;
      }
      setAvatarUrl(data.avatarUrl ?? "");
      onUpdated({
        name: name.trim() || user.name || "User",
        avatarUrl: data.avatarUrl ?? null,
      });
      showToast(locale === "vi" ? "Đã cập nhật ảnh đại diện" : "Avatar updated", "success");
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isDark =
        typeof document !== "undefined" &&
        document.documentElement.classList.contains("dark");

      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          avatarUrl: avatarUrl.trim() || null,
          jobTitle: jobTitle.trim() || null,
          department: department.trim() || null,
          bio: bio.trim() || null,
          timezone,
          preferences: {
            locale,
            theme: isDark ? "dark" : "light",
            notifyOnAssigned: notifyAssigned,
            notifyOnMention: notifyMention,
            notifyOnStatusChanged: notifyStatus,
          },
          currentPassword: hasPassword ? currentPassword || undefined : undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Failed to save profile", "error");
        return;
      }
      showToast(
        locale === "vi" ? "Đã cập nhật hồ sơ cá nhân" : "Profile updated successfully",
        "success"
      );
      onUpdated({
        name: data.user.name,
        avatarUrl: data.user.avatarUrl ?? null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const displayAvatar =
    avatarUrl ||
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
      name || user.email || "user"
    )}`;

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
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 id="profile-modal-title" className="text-sm font-semibold">
              {t.profile.title}
            </h3>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Tab */}
        <div className="px-6 pt-3 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("work")}
            className={cn(
              "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 cursor-pointer",
              activeTab === "work"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-zinc-400"
            )}
          >
            <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
            {t.profile.tabWork}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("prefs")}
            className={cn(
              "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 cursor-pointer",
              activeTab === "prefs"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-zinc-400"
            )}
          >
            <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
            {t.profile.tabPrefs}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className={cn(
              "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 cursor-pointer",
              activeTab === "security"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-zinc-400"
            )}
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {t.profile.tabSecurity}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* TAB 1: Work Profile + 3 KPI */}
          {activeTab === "work" && (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b] p-3 text-center">
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                    {t.profile.openTasks}
                  </div>
                  <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                    {stats.openTasksCount}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b] p-3 text-center">
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                    {t.profile.doneTasks}
                  </div>
                  <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {stats.completedTasksCount}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b] p-3 text-center">
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {t.profile.loggedHours}
                  </div>
                  <div className="text-lg font-bold text-slate-800 dark:text-zinc-100 tabular-nums mt-0.5">
                    {stats.totalLoggedHours}h
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <img
                  src={displayAvatar}
                  alt={name || "Avatar"}
                  width={56}
                  height={56}
                  className="w-14 h-14 rounded-full border border-slate-200 dark:border-white/15 object-cover shrink-0"
                />
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">{user.email}</div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {t.profile.uploadAvatar}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                  {t.profile.fullName}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                    {t.profile.jobTitle}
                  </label>
                  <input
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Frontend Engineer, PM…"
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                    {t.profile.department}
                  </label>
                  <input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Engineering, Product…"
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                  {t.profile.bio}
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="React, Next.js, TypeScript, System Design…"
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1">
                  {t.profile.timezone}
                </label>
                <CustomSelect
                  ariaLabel={t.profile.timezone}
                  value={timezone}
                  onChange={setTimezone}
                  options={TIMEZONE_OPTIONS}
                  className="w-full"
                />
              </div>
            </>
          )}

          {/* TAB 2: Preferences & Alerts */}
          {activeTab === "prefs" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b]/70">
                <div>
                  <div className="text-xs font-semibold">{t.profile.language}</div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    English / Tiếng Việt
                  </div>
                </div>
                <CustomSelect
                  ariaLabel={t.profile.language}
                  value={locale}
                  onChange={(val) => setLocale(val as "en" | "vi")}
                  searchable={false}
                  size="xs"
                  className="w-32 bg-white dark:bg-[#111114]"
                  options={[
                    { value: "en", label: "English (EN)" },
                    { value: "vi", label: "Tiếng Việt (VI)" },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b]/70">
                <div>
                  <div className="text-xs font-semibold">{t.profile.theme}</div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {t.common.lightMode} / {t.common.darkMode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAppTheme()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111114] text-xs font-medium cursor-pointer"
                >
                  {locale === "vi" ? "Đổi Sáng / Tối" : "Toggle Theme"}
                </button>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-2.5 text-xs">
                <div className="font-semibold flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                  {t.profile.notifications}
                </div>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-600 dark:text-zinc-300">
                    {t.profile.notifyAssigned}
                  </span>
                  <input
                    type="checkbox"
                    checked={notifyAssigned}
                    onChange={(e) => setNotifyAssigned(e.target.checked)}
                    className="accent-indigo-600 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-600 dark:text-zinc-300">
                    {t.profile.notifyMention}
                  </span>
                  <input
                    type="checkbox"
                    checked={notifyMention}
                    onChange={(e) => setNotifyMention(e.target.checked)}
                    className="accent-indigo-600 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-600 dark:text-zinc-300">
                    {t.profile.notifyStatus}
                  </span>
                  <input
                    type="checkbox"
                    checked={notifyStatus}
                    onChange={(e) => setNotifyStatus(e.target.checked)}
                    className="accent-indigo-600 w-4 h-4"
                  />
                </label>
              </div>
            </div>
          )}

          {/* TAB 3: Security & Linked Accounts */}
          {activeTab === "security" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b]/70 space-y-2.5">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                  {t.profile.linkedAccounts}
                </div>
                {(["google", "github"] as const).map((p) => {
                  const linked = linkedProviders.includes(p);
                  return (
                    <div
                      key={p}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-white dark:bg-[#111114] border border-slate-200/80 dark:border-white/[0.08]"
                    >
                      <span className="font-medium capitalize">{p}</span>
                      {linked ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.profile.connected}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-zinc-500">
                          {t.profile.notConnected}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                  {hasPassword ? t.profile.changePassword : t.profile.setPassword}
                </div>
                {hasPassword && (
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder={t.profile.currentPassword}
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs"
                  />
                )}
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.profile.newPassword}
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs text-slate-600 dark:text-zinc-400 cursor-pointer"
            >
              {t.common.close}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 text-xs font-semibold cursor-pointer"
            >
              {saving ? t.common.saving : t.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
