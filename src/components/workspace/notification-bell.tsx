"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  AtSign,
  Bell,
  CalendarClock,
  CheckCheck,
  MessageSquare,
  Trash2,
  UserCheck,
} from "lucide-react";
import { NotificationItem, NotificationTypeValue, TaskItem } from "@/types/app";
import { cn, formatDateShort } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";

interface NotificationBellProps {
  onSelectTaskById: (taskId: string, projectId?: string) => void;
  dueAlertTasks?: TaskItem[];
}

// Icon và màu phân loại cho đủ 5 loại thông báo In-App
function getNotificationTypeStyle(type: NotificationTypeValue) {
  switch (type) {
    case "TASK_ASSIGNED":
      return {
        icon: UserCheck,
        badgeClass: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
      };
    case "MENTIONED":
      return {
        icon: AtSign,
        badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
      };
    case "TASK_COMMENTED":
      return {
        icon: MessageSquare,
        badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
      };
    case "TASK_STATUS_CHANGED":
      return {
        icon: ArrowRightLeft,
        badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      };
    case "TASK_BLOCKED":
      return {
        icon: AlertTriangle,
        badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
      };
  }
}

// Chuông thông báo In-app trên Topbar (hỗ trợ lọc Tất cả/Chưa đọc, xóa thông báo, nhắc hạn chót)
export function NotificationBell({
  onSelectTaskById,
  dueAlertTasks = [],
}: NotificationBellProps) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "unread">("all");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    }
  }, []);

  // Tải thông báo định kỳ, tự tạm dừng khi tab trình duyệt đang ẩn để tiết kiệm tài nguyên
  useEffect(() => {
    let active = true;

    async function syncIfVisible() {
      if (!active || document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/notifications");
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;
        setNotifications(data.notifications ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      } catch {
        // Bỏ qua lỗi mạng tạm thời
      }
    }

    void syncIfVisible();
    const timer = window.setInterval(() => {
      void syncIfVisible();
    }, 30000);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void syncIfVisible();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("mousedown", onClickOutside);
    return () => window.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const visibleNotifications = useMemo(
    () =>
      filterMode === "unread"
        ? notifications.filter((n) => !n.isRead)
        : notifications,
    [notifications, filterMode]
  );

  const hasReadItems = useMemo(
    () => notifications.some((n) => n.isRead),
    [notifications]
  );

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
  }

  async function handleClearRead() {
    setNotifications((prev) => prev.filter((n) => !n.isRead));
    await fetch("/api/notifications?clearRead=1", { method: "DELETE" });
  }

  async function handleDeleteOne(e: React.MouseEvent, item: NotificationItem) {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));
    if (!item.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    await fetch(
      `/api/notifications?notificationId=${encodeURIComponent(item.id)}`,
      { method: "DELETE" }
    );
  }

  async function handleClickNotification(item: NotificationItem) {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: item.id }),
      }).catch(() => {});
    }
    setOpen(false);
    if (item.taskId) {
      onSelectTaskById(item.taskId, item.task?.projectId);
    }
  }

  const totalBadgeCount = unreadCount + dueAlertTasks.length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={t.modals.notificationsTitle}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void loadNotifications();
        }}
        className="relative p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
      >
        <Bell className="w-3.5 h-3.5" aria-hidden="true" />
        {totalBadgeCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {totalBadgeCount > 9 ? "9+" : totalBadgeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl z-50 overflow-hidden modal-surface">
          {/* Header & Action */}
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">
                {t.modals.notificationsTitle} ({unreadCount})
              </span>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> {t.modals.markAllRead}
                  </button>
                )}
                {hasReadItems && (
                  <button
                    type="button"
                    onClick={handleClearRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />{" "}
                    {locale === "vi" ? "Dọn đã đọc" : "Clear read"}
                  </button>
                )}
              </div>
            </div>

            {/* Tab lọc Tất cả / Chưa đọc */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/[0.06] p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={cn(
                  "flex-1 text-[11px] font-medium py-1 rounded-md transition-colors cursor-pointer",
                  filterMode === "all"
                    ? "bg-white dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 shadow-xs"
                    : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                )}
              >
                {t.common.all} ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("unread")}
                className={cn(
                  "flex-1 text-[11px] font-medium py-1 rounded-md transition-colors cursor-pointer",
                  filterMode === "unread"
                    ? "bg-white dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 shadow-xs"
                    : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                )}
              >
                {locale === "vi" ? "Chưa đọc" : "Unread"} ({unreadCount})
              </button>
            </div>
          </div>

          {/* Nhắc hạn chót cá nhân (Quá hạn / Đến hạn hôm nay) */}
          {dueAlertTasks.length > 0 && (
            <div className="px-4 py-2.5 bg-amber-50/90 dark:bg-amber-500/10 border-b border-amber-200/80 dark:border-amber-500/20 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t.modals.dueAlertsTitle} ({dueAlertTasks.length})
                </span>
              </div>
              <div className="space-y-1">
                {dueAlertTasks.slice(0, 3).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onSelectTaskById(task.id, task.projectId);
                    }}
                    className="w-full text-left flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-md bg-white/80 dark:bg-black/25 hover:bg-white dark:hover:bg-black/40 text-slate-800 dark:text-zinc-200 cursor-pointer"
                  >
                    <span className="truncate">
                      <span className="font-mono text-amber-700 dark:text-amber-300 mr-1.5">
                        {task.code}
                      </span>
                      {task.title}
                    </span>
                    {task.dueDate && (
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 shrink-0 tabular-nums">
                        {formatDateShort(task.dueDate, locale)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Danh sách thông báo */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06]">
            {visibleNotifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
                {t.modals.noNotifications}
              </div>
            ) : (
              visibleNotifications.map((n) => {
                const style = getNotificationTypeStyle(n.type);
                const Icon = style.icon;
                return (
                  <div
                    key={n.id}
                    onClick={() => handleClickNotification(n)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        void handleClickNotification(n);
                      }
                    }}
                    className={cn(
                      "group w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition flex items-start gap-2.5 cursor-pointer",
                      !n.isRead && "bg-indigo-50/60 dark:bg-indigo-500/[0.08]"
                    )}
                  >
                    <div
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                        style.badgeClass
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-900 dark:text-zinc-100 truncate">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-indigo-500 dark:bg-indigo-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-zinc-400 line-clamp-2">
                        {n.message}
                      </p>
                      <span className="block text-[10px] text-slate-400 dark:text-zinc-500 tabular-nums">
                        {formatDateShort(n.createdAt, locale)}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={t.common.delete}
                      onClick={(e) => handleDeleteOne(e, n)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
