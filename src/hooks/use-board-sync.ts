"use client";

import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { TaskItem } from "@/types/app";

interface UseBoardSyncOptions {
  projectId: string | undefined;
  paused: boolean;
  locale: "en" | "vi";
  intervalMs?: number;
  setTasks: Dispatch<SetStateAction<TaskItem[]>>;
  setTotalTaskCount: Dispatch<SetStateAction<number>>;
  onFullRefresh: (projectId: string) => Promise<void>;
}

// Hook đồng bộ Realtime nhẹ giữa nhiều thành viên trên cùng Board (Smart Incremental Sync theo updatedSince)
export function useBoardSync({
  projectId,
  paused,
  locale,
  intervalMs = 10_000,
  setTasks,
  setTotalTaskCount,
  onFullRefresh,
}: UseBoardSyncOptions) {
  const lastServerTimeRef = useRef<string>(new Date().toISOString());
  const inFlightRef = useRef(false);
  const [syncedInfo, setSyncedInfo] = useState<{
    projectId: string;
    at: number;
  } | null>(null);

  // Đặt lại mốc thời gian máy chủ khi chuyển dự án
  useEffect(() => {
    lastServerTimeRef.current = new Date().toISOString();
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;

    let cancelled = false;

    async function syncDelta() {
      if (cancelled || paused || inFlightRef.current) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }

      inFlightRef.current = true;
      try {
        const params = new URLSearchParams({
          projectId: projectId!,
          since: lastServerTimeRef.current,
        });
        const res = await fetch(`/api/tasks/sync?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;

        const data = (await res.json()) as {
          updatedTasks?: TaskItem[];
          deletedTaskIds?: string[];
          totalCount?: number;
          serverTime?: string;
          fullRefreshRequired?: boolean;
        };

        if (data.serverTime) {
          lastServerTimeRef.current = data.serverTime;
        }
        if (typeof data.totalCount === "number") {
          setTotalTaskCount(data.totalCount);
        }

        if (data.fullRefreshRequired) {
          await onFullRefresh(projectId!);
          setSyncedInfo({ projectId: projectId!, at: Date.now() });
          return;
        }

        const updatedTasks = data.updatedTasks ?? [];
        const deletedIds = new Set(data.deletedTaskIds ?? []);

        if (updatedTasks.length > 0 || deletedIds.size > 0) {
          setTasks((prev) => {
            const updatedMap = new Map(updatedTasks.map((t) => [t.id, t]));
            const next: TaskItem[] = [];
            for (const existing of prev) {
              if (deletedIds.has(existing.id)) continue;
              const replacement = updatedMap.get(existing.id);
              if (replacement) {
                next.push(replacement);
                updatedMap.delete(existing.id);
              } else {
                next.push(existing);
              }
            }
            // Thêm các task mới tạo từ thành viên khác
            for (const created of updatedMap.values()) {
              next.push(created);
            }
            return next.sort((a, b) => a.position - b.position);
          });
        }

        setSyncedInfo({ projectId: projectId!, at: Date.now() });
      } catch {
        // Bỏ qua lỗi mạng tạm thời, lần sync kế tiếp sẽ tự phục hồi
      } finally {
        inFlightRef.current = false;
      }
    }

    const timer = window.setInterval(() => {
      void syncDelta();
    }, intervalMs);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void syncDelta();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [projectId, paused, intervalMs, setTasks, setTotalTaskCount, onFullRefresh]);

  const lastSyncedAt =
    syncedInfo && syncedInfo.projectId === projectId ? syncedInfo.at : null;

  const syncStatusLabel = lastSyncedAt
    ? locale === "vi"
      ? "Đồng bộ trực tiếp"
      : "Live sync"
    : null;

  return { syncStatusLabel, lastSyncedAt };
}
