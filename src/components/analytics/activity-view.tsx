"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { formatDateShort } from "@/lib/utils";

interface ActivityFeedItem {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
  actor: { id: string; name: string; avatarUrl?: string | null };
  task: { id: string; code: string; title: string };
}

// Giao diện hiển thị dòng thời gian hoạt động gần đây của dự án
export function ActivityView({
  projectId,
  onOpenTaskById,
}: {
  projectId: string;
  onOpenTaskById: (taskId: string) => void;
}) {
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const loading = loadedProjectId !== projectId;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/activities?projectId=${encodeURIComponent(projectId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.activities) {
          setActivities(data.activities);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedProjectId(projectId);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  if (loading) {
    return (
      <div className="space-y-2.5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-14 rounded-xl bg-zinc-200/50 dark:bg-zinc-900/50 animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-teal-900/10 dark:border-teal-500/20 bg-white/90 dark:bg-[#0a1814]/80 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-teal-900/10 dark:border-teal-500/15 flex items-center gap-2">
        <Activity className="w-4 h-4 text-teal-400" aria-hidden="true" />
        <h3 className="text-sm font-semibold">Nhật ký hoạt động gần đây</h3>
      </div>

      {activities.length === 0 ? (
        <div className="py-12 text-center text-xs text-zinc-500">
          Chưa có hoạt động nào được ghi nhận trong dự án này.
        </div>
      ) : (
        <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {activities.map((act) => (
            <div
              key={act.id}
              className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition-colors"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs text-zinc-700 dark:text-zinc-300">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {act.actor.name}
                  </span>{" "}
                  — {act.detail}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTaskById(act.task.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-indigo-500 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <span className="font-mono text-[11px]">{act.task.code}</span>
                  <span className="truncate">{act.task.title}</span>
                </button>
              </div>
              <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
                {formatDateShort(act.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
