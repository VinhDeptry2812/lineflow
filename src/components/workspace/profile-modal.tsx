"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Bell,
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  Link2,
  Loader2,
  Lock,
  Moon,
  Sliders,
  Sun,
  Upload,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { useI18n } from "@/components/providers/i18n-provider";
import { toggleAppTheme } from "@/lib/theme";
import {
  animateModalEnter,
  animateModalExit,
  animateTabPanelEnter,
  MOTION,
  shouldReduceMotion,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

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

// Modal Hồ sơ cá nhân bố cục 2 cột kiểu Linear / Notion đồng bộ với ProjectSettingsModal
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

  const backdropRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const hasPositionedIndicatorRef = useRef(false);
  const closingRef = useRef(false);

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

  // Đóng modal có hoạt ảnh GSAP 2 chiều
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    animateModalExit(backdropRef.current, surfaceRef.current, onClose);
  }, [onClose]);

  useGSAP(
    () => {
      animateModalEnter(backdropRef.current, surfaceRef.current);
    },
    { scope: backdropRef }
  );

  // Hiệu ứng trượt thanh chỉ báo ở Sidebar trái & fade-slide nội dung cột phải
  useGSAP(
    () => {
      animateTabPanelEnter(panelRef.current);

      const nav = navRef.current;
      const indicator = indicatorRef.current;
      if (!nav || !indicator) return;
      const activeBtn = nav.querySelector<HTMLButtonElement>(
        `[data-profile-tab="${activeTab}"]`
      );
      if (!activeBtn) return;

      const targetY = activeBtn.offsetTop + 6;
      const targetHeight = Math.max(16, activeBtn.offsetHeight - 12);

      if (shouldReduceMotion() || !hasPositionedIndicatorRef.current) {
        gsap.set(indicator, { y: targetY, height: targetHeight, opacity: 1 });
        hasPositionedIndicatorRef.current = true;
      } else {
        gsap.to(indicator, {
          y: targetY,
          height: targetHeight,
          opacity: 1,
          duration: MOTION.base,
          ease: MOTION.easeOut,
        });
      }
    },
    { scope: surfaceRef, dependencies: [activeTab] }
  );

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
      if (e.key === "Escape") requestClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [requestClose]);

  const navItems = useMemo(
    () => [
      { id: "work" as const, label: t.profile.tabWork, icon: Briefcase },
      { id: "prefs" as const, label: t.profile.tabPrefs, icon: Sliders },
      { id: "security" as const, label: t.profile.tabSecurity, icon: Lock },
    ],
    [t.profile.tabPrefs, t.profile.tabSecurity, t.profile.tabWork]
  );

  const currentTabMeta = useMemo(() => {
    switch (activeTab) {
      case "work":
        return {
          title: t.profile.tabWork,
          subtitle:
            locale === "vi"
              ? "Cập nhật ảnh đại diện, thông tin vai trò, múi giờ và theo dõi hiệu suất cá nhân."
              : "Update your avatar, role details, timezone, and personal work summary.",
        };
      case "prefs":
        return {
          title: t.profile.tabPrefs,
          subtitle:
            locale === "vi"
              ? "Tùy chỉnh ngôn ngữ, chế độ sáng/tối và các loại thông báo công việc."
              : "Customize language, appearance mode, and notification triggers.",
        };
      case "security":
        return {
          title: t.profile.tabSecurity,
          subtitle:
            locale === "vi"
              ? "Quản lý tài khoản OAuth đã liên kết và thiết lập mật khẩu đăng nhập."
              : "Manage linked OAuth providers and update your account password.",
        };
    }
  }, [
    activeTab,
    locale,
    t.profile.tabPrefs,
    t.profile.tabSecurity,
    t.profile.tabWork,
  ]);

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
      showToast(
        locale === "vi" ? "Đã cập nhật ảnh đại diện" : "Avatar updated",
        "success"
      );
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
        locale === "vi"
          ? "Đã cập nhật hồ sơ cá nhân"
          : "Profile updated successfully",
        "success"
      );
      onUpdated({
        name: data.user.name,
        avatarUrl: data.user.avatarUrl ?? null,
      });
      requestClose();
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
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={requestClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-3 sm:p-5 overscroll-contain"
    >
      <div
        ref={surfaceRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl h-[min(84vh,660px)] flex flex-col md:flex-row overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl will-change-transform"
      >
        {/* Cột trái: Thẻ định danh thu gọn + Menu điều hướng dọc có GSAP indicator */}
        <aside className="hidden md:flex w-56 shrink-0 flex-col border-r border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#0d0d10]">
          <div className="p-4 border-b border-slate-200/70 dark:border-white/[0.06]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={displayAvatar}
                alt={name || "Avatar"}
                width={36}
                height={36}
                className="w-9 h-9 rounded-full border border-slate-200 dark:border-white/15 object-cover shrink-0"
              />
              <div className="min-w-0">
                <h3
                  id="profile-modal-title"
                  className="text-control font-semibold text-slate-900 dark:text-zinc-50 truncate"
                >
                  {name || t.profile.title}
                </h3>
                <p className="text-micro text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                  {user.email}
                </p>
              </div>
            </div>
          </div>

          <nav
            ref={navRef}
            aria-label={t.profile.title}
            className="relative flex-1 overflow-y-auto p-3 space-y-0.5"
          >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-0 w-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400 opacity-0 will-change-transform"
            />
            <div className="px-2.5 pb-1.5 text-micro font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              {locale === "vi" ? "Tài khoản cá nhân" : "Account"}
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-profile-tab={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "w-full flex items-center gap-2 pl-3 pr-2.5 py-2 rounded-lg text-control font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-indigo-50/90 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 font-semibold"
                      : "text-slate-600 dark:text-zinc-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-zinc-100"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tóm tắt giờ làm việc ở chân Sidebar */}
          <div className="px-4 py-3 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between text-micro text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {t.profile.loggedHours}
            </span>
            <span className="font-mono font-semibold text-slate-700 dark:text-zinc-200 tabular-nums">
              {stats.totalLoggedHours}h
            </span>
          </div>
        </aside>

        {/* Cột phải: Nội dung Setting Cards + Header/Footer cố định */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Header cố định */}
          <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
            <div className="min-w-0">
              <h4 className="text-base font-semibold tracking-[-0.015em] text-slate-900 dark:text-zinc-50 truncate">
                {currentTabMeta.title}
              </h4>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {currentTabMeta.subtitle}
              </p>
            </div>
            <button
              type="button"
              aria-label={t.common.close}
              onClick={requestClose}
              className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Thanh tab ngang trên màn hình nhỏ (< md) */}
          <div className="flex md:hidden items-center gap-1 overflow-x-auto px-4 py-2 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0d0d10] shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer",
                    active
                      ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "text-slate-500 dark:text-zinc-400"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Biểu mẫu cuộn độc lập */}
          <form
            id="profile-settings-form"
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6"
          >
            <div ref={panelRef} className="space-y-4">
              {/* MỤC 1: Hồ sơ công việc */}
              {activeTab === "work" && (
                <>
                  {/* Hero Identity Card: Avatar + Upload + 3 KPI gọn hàng */}
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="relative group shrink-0">
                        <img
                          src={displayAvatar}
                          alt={name || "Avatar"}
                          width={64}
                          height={64}
                          className="w-16 h-16 rounded-full border-2 border-white dark:border-white/15 shadow-xs object-cover"
                        />
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => fileInputRef.current?.click()}
                          aria-label={t.profile.uploadAvatar}
                          className="absolute inset-0 rounded-full bg-slate-950/55 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                        >
                          {uploadingAvatar ? (
                            <Loader2
                              className="w-4 h-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Camera className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleAvatarUpload}
                          className="hidden"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-sm font-semibold text-slate-900 dark:text-zinc-50 truncate">
                          {name || user.name || "User"}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {user.email}
                          {jobTitle ? ` · ${jobTitle}` : ""}
                        </div>
                        <div className="pt-1">
                          <button
                            type="button"
                            disabled={uploadingAvatar}
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer tactile-press"
                          >
                            {uploadingAvatar ? (
                              <Loader2
                                className="w-3.5 h-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {t.profile.uploadAvatar}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Hàng 3 KPI hiệu suất cá nhân gọn đẹp */}
                    <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-200/70 dark:border-white/[0.06]">
                      <div className="rounded-lg bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-white/[0.07] px-3 py-2">
                        <div className="text-micro text-slate-500 dark:text-zinc-400">
                          {t.profile.openTasks}
                        </div>
                        <div className="text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                          {stats.openTasksCount}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-white/[0.07] px-3 py-2">
                        <div className="text-micro text-slate-500 dark:text-zinc-400">
                          {t.profile.doneTasks}
                        </div>
                        <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                          {stats.completedTasksCount}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-white/[0.07] px-3 py-2">
                        <div className="text-micro text-slate-500 dark:text-zinc-400">
                          {t.profile.loggedHours}
                        </div>
                        <div className="text-base font-bold text-slate-800 dark:text-zinc-100 tabular-nums mt-0.5">
                          {stats.totalLoggedHours}h
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Card Thông tin chi tiết */}
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      {locale === "vi" ? "Thông tin cá nhân" : "Personal Details"}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-full-name"
                        className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                      >
                        {t.profile.fullName}
                      </label>
                      <input
                        id="profile-full-name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-control focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="profile-job-title"
                          className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                        >
                          {t.profile.jobTitle}
                        </label>
                        <input
                          id="profile-job-title"
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          placeholder="Frontend Engineer, PM…"
                          className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="profile-department"
                          className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                        >
                          {t.profile.department}
                        </label>
                        <input
                          id="profile-department"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          placeholder="Engineering, Product…"
                          className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="profile-bio"
                        className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                      >
                        {t.profile.bio}
                      </label>
                      <textarea
                        id="profile-bio"
                        rows={2}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="React, Next.js, TypeScript, System Design…"
                        className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                        {t.profile.timezone}
                      </label>
                      <CustomSelect
                        ariaLabel={t.profile.timezone}
                        value={timezone}
                        onChange={setTimezone}
                        options={TIMEZONE_OPTIONS}
                        className="w-full bg-white dark:bg-[#18181b]"
                      />
                    </div>
                  </section>
                </>
              )}

              {/* MỤC 2: Tùy chọn giao diện & Thông báo */}
              {activeTab === "prefs" && (
                <>
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                    <div className="flex items-center justify-between gap-4 pb-3">
                      <div>
                        <div className="text-control font-medium text-slate-800 dark:text-zinc-100">
                          {t.profile.language}
                        </div>
                        <div className="text-micro text-slate-500 dark:text-zinc-400 mt-0.5">
                          English / Tiếng Việt
                        </div>
                      </div>
                      <CustomSelect
                        ariaLabel={t.profile.language}
                        value={locale}
                        onChange={(val) => setLocale(val as "en" | "vi")}
                        searchable={false}
                        size="xs"
                        className="w-36 bg-white dark:bg-[#18181b]"
                        options={[
                          { value: "en", label: "English (EN)" },
                          { value: "vi", label: "Tiếng Việt (VI)" },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-3">
                      <div>
                        <div className="text-control font-medium text-slate-800 dark:text-zinc-100">
                          {t.profile.theme}
                        </div>
                        <div className="text-micro text-slate-500 dark:text-zinc-400 mt-0.5">
                          {t.common.lightMode} / {t.common.darkMode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAppTheme()}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#18181b] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer tactile-press"
                      >
                        <Sun
                          className="w-3.5 h-3.5 text-amber-500 hidden dark:block"
                          aria-hidden="true"
                        />
                        <Moon
                          className="w-3.5 h-3.5 text-indigo-600 block dark:hidden"
                          aria-hidden="true"
                        />
                        <span>
                          {locale === "vi" ? "Đổi Sáng / Tối" : "Toggle Theme"}
                        </span>
                      </button>
                    </div>
                  </section>

                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Bell
                        className="w-3.5 h-3.5 text-indigo-500"
                        aria-hidden="true"
                      />
                      {t.profile.notifications}
                    </div>

                    <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                      <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                        <span className="text-control text-slate-700 dark:text-zinc-200">
                          {t.profile.notifyAssigned}
                        </span>
                        <ToggleSwitch
                          checked={notifyAssigned}
                          onChange={setNotifyAssigned}
                          ariaLabel={t.profile.notifyAssigned}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                        <span className="text-control text-slate-700 dark:text-zinc-200">
                          {t.profile.notifyMention}
                        </span>
                        <ToggleSwitch
                          checked={notifyMention}
                          onChange={setNotifyMention}
                          ariaLabel={t.profile.notifyMention}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                        <span className="text-control text-slate-700 dark:text-zinc-200">
                          {t.profile.notifyStatus}
                        </span>
                        <ToggleSwitch
                          checked={notifyStatus}
                          onChange={setNotifyStatus}
                          ariaLabel={t.profile.notifyStatus}
                        />
                      </div>
                    </div>
                  </section>
                </>
              )}

              {/* MỤC 3: Bảo mật & Tài khoản liên kết */}
              {activeTab === "security" && (
                <>
                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Link2
                        className="w-3.5 h-3.5 text-indigo-500"
                        aria-hidden="true"
                      />
                      {t.profile.linkedAccounts}
                    </div>
                    {(["google", "github"] as const).map((provider) => {
                      const linked = linkedProviders.includes(provider);
                      return (
                        <div
                          key={provider}
                          className="flex items-center justify-between text-xs px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-white/[0.08]"
                        >
                          <span className="font-medium capitalize text-slate-800 dark:text-zinc-100">
                            {provider}
                          </span>
                          {linked ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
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
                  </section>

                  <section className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] p-4 space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Lock
                        className="w-3.5 h-3.5 text-indigo-500"
                        aria-hidden="true"
                      />
                      {hasPassword
                        ? t.profile.changePassword
                        : t.profile.setPassword}
                    </div>
                    {hasPassword && (
                      <div>
                        <label
                          htmlFor="profile-current-pw"
                          className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                        >
                          {t.profile.currentPassword}
                        </label>
                        <input
                          id="profile-current-pw"
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                        />
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor="profile-new-pw"
                        className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1"
                      >
                        {t.profile.newPassword}
                      </label>
                      <input
                        id="profile-new-pw"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-lg bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                      />
                    </div>
                  </section>
                </>
              )}
            </div>
          </form>

          {/* Footer cố định */}
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#0d0d10]/80 shrink-0">
            <span className="text-micro text-slate-400 dark:text-zinc-500 hidden sm:inline">
              {locale === "vi" ? "Nhấn Esc để đóng nhanh" : "Press Esc to close"}
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={requestClose}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer tactile-press"
              >
                {t.common.close}
              </button>
              <button
                type="submit"
                form="profile-settings-form"
                disabled={saving}
                className="px-4 py-2 rounded-lg btn-primary disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer tactile-press"
              >
                {saving && (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{saving ? t.common.saving : t.common.save}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
