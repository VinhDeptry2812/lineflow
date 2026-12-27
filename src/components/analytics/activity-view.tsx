"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { formatDateShort } from "@/lib/utils";
import { useI18n } from "@/components/providers/i18n-provider";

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
  const { t, locale } = useI18n();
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
    <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] shadow-xs overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center gap-2">
        <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          {t.analytics.activityTitle}
        </h3>
      </div>

      {activities.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-500">
          {t.analytics.noActivity}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
          {activities.map((act) => (
            <div
              key={act.id}
              className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs text-slate-700 dark:text-zinc-300">
                  <span className="font-semibold text-slate-900 dark:text-zinc-100">
                    {act.actor.name}
                  </span>{" "}
                  — {act.detail}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTaskById(act.task.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded cursor-pointer"
                >
                  <span className="font-mono text-[11px]">{act.task.code}</span>
                  <span className="truncate">{act.task.title}</span>
                </button>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-zinc-500 tabular-nums shrink-0">
                {formatDateShort(act.createdAt, locale)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
