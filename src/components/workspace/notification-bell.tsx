"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { NotificationItem } from "@/types/app";
import { cn, formatDateShort } from "@/lib/utils";

interface NotificationBellProps {
  onSelectTaskById: (taskId: string, projectId?: string) => void;
}

// Chuông thông báo In-app trên Topbar (hỗ trợ Smart Polling theo trạng thái tab và Light/Dark Mode)
export function NotificationBell({ onSelectTaskById }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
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

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Thông báo"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void loadNotifications();
        }}
        className="relative p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
      >
        <Bell className="w-3.5 h-3.5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl z-50 overflow-hidden modal-surface">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.08]">
            <span className="text-xs font-semibold">
              Thông báo ({unreadCount} chưa đọc)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> Đánh dấu đã đọc
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06]">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-500">
                Chưa có thông báo nào.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleClickNotification(n)}
                  className={cn(
                    "w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition space-y-1 cursor-pointer",
                    !n.isRead && "bg-indigo-50/60 dark:bg-indigo-500/[0.08]"
                  )}
                >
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
                  <span className="block text-[10px] text-slate-400 dark:text-zinc-500">
                    {formatDateShort(n.createdAt)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
