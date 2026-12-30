"use client";

import { useEffect, useState } from "react";
import {
  ActiveWorklogTimer,
  clearActiveTimer,
  formatTimerSeconds,
  getActiveTimer,
  subscribeActiveTimer,
} from "@/lib/worklog-timer";

interface UseWorklogTimerBarOptions {
  locale: "en" | "vi";
  unknownErrorMessage: string;
  currentProjectId?: string;
  showToast: (message: string, type?: "success" | "error" | "info") => void;
  onRefreshTasks: (projectId: string) => Promise<void>;
}

// Hook đồng bộ bộ đếm thời gian Worklog đang chạy (localStorage) lên thanh Topbar
export function useWorklogTimerBar({
  locale,
  unknownErrorMessage,
  currentProjectId,
  showToast,
  onRefreshTasks,
}: UseWorklogTimerBarOptions) {
  const [activeTimer, setActiveTimer] = useState<ActiveWorklogTimer | null>(null);
  const [timerElapsed, setTimerElapsed] = useState(0);
  const [stoppingTimer, setStoppingTimer] = useState(false);

  useEffect(() => {
    const syncInitial = () => {
      const init = getActiveTimer();
      if (init) {
        setActiveTimer(init);
        setTimerElapsed(
          Math.max(0, Math.floor((Date.now() - init.startedAt) / 1000))
        );
      }
    };
    const frameId = window.requestAnimationFrame(syncInitial);
    const unsub = subscribeActiveTimer((next) => {
      setActiveTimer(next);
      setTimerElapsed(
        next ? Math.max(0, Math.floor((Date.now() - next.startedAt) / 1000)) : 0
      );
    });
    return () => {
      window.cancelAnimationFrame(frameId);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!activeTimer) return;
    const id = window.setInterval(() => {
      setTimerElapsed(
        Math.max(0, Math.floor((Date.now() - activeTimer.startedAt) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  async function handleStopTopbarTimer() {
    if (!activeTimer || stoppingTimer) return;
    setStoppingTimer(true);
    const snapshot = activeTimer;
    const elapsedSec = Math.max(
      1,
      Math.floor((Date.now() - snapshot.startedAt) / 1000)
    );
    const hours = Math.max(0.1, Math.round((elapsedSec / 3600) * 10) / 10);
    try {
      const res = await fetch(`/api/tasks/${snapshot.taskId}/worklogs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hours,
          note: `Timer (${formatTimerSeconds(elapsedSec)})`,
        }),
      });
      clearActiveTimer();
      if (res.ok) {
        showToast(
          locale === "vi"
            ? `Đã lưu ${hours}h cho ${snapshot.taskCode}`
            : `Logged ${hours}h to ${snapshot.taskCode}`,
          "success"
        );
        if (currentProjectId) await onRefreshTasks(currentProjectId);
      } else {
        showToast(unknownErrorMessage, "error");
      }
    } finally {
      setStoppingTimer(false);
    }
  }

  return {
    activeTimer,
    timerElapsed,
    stoppingTimer,
    handleStopTopbarTimer,
  };
}
