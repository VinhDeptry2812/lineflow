"use client";

import { useMemo, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Download, FileJson, Loader2, Sparkles } from "lucide-react";
import {
  STATUS_COLUMNS,
  SprintItem,
  TaskItem,
  WorkspaceMemberItem,
} from "@/types/app";
import { MarkdownText } from "@/components/ui/markdown-text";
import { computeSprintBurndown } from "@/lib/burndown";
import {
  computeCycleAndLeadTime,
  computeSprintBurnup,
  formatDurationHours,
} from "@/lib/metrics";
import { exportTasksToCsv } from "@/lib/csv";
import { useI18n } from "@/components/providers/i18n-provider";

interface AnalyticsViewProps {
  projectId: string;
  tasks: TaskItem[];
  sprints?: SprintItem[];
  members: WorkspaceMemberItem[];
}

// Bảng màu biểu đồ đồng bộ hệ Precision Indigo & Emerald
const PIE_COLORS = ["#64748b", "#f59e0b", "#6366f1", "#10b981"];

// Kiểu Tooltip biểu đồ sắc nét trên cả Light Mode và Dark Mode
const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--surface-card, #18181b)",
  border: "1px solid rgba(148, 163, 184, 0.25)",
  borderRadius: "10px",
  fontSize: "12px",
  color: "inherit",
};

// Giao diện thống kê tiến độ dự án, biểu đồ Velocity / Burndown và tóm tắt bằng AI
export function AnalyticsView({
  projectId,
  tasks,
  sprints = [],
  members,
}: AnalyticsViewProps) {
  const { t, locale, getStatusLabel } = useI18n();
  const [summary, setSummary] = useState<string>("");
  const [aiSource, setAiSource] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const statusData = STATUS_COLUMNS.map((col) => ({
    name: getStatusLabel(col.id, col.label),
    value: tasks.filter((t) => t.status === col.id).length,
  }));

  const memberData = [
    ...members.map((m) => ({
      name: m.user.name.split(" ")[0],
      tasks: tasks.filter((t) => t.assigneeId === m.user.id).length,
    })),
    {
      name: t.common.unassigned,
      tasks: tasks.filter((t) => !t.assigneeId).length,
    },
  ];

  const doneCount = tasks.filter((t) => t.status === "DONE").length;
  const progressPercent =
    tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const committedKey = locale === "vi" ? "Cam kết" : "Committed";
  const completedKey = locale === "vi" ? "Hoàn thành" : "Completed";

  // Dữ liệu Sprint Velocity (Story Points cam kết vs hoàn thành)
  const velocityData = sprints.slice(0, 6).reverse().map((sp) => {
    const spTasks = tasks.filter((t) => t.sprintId === sp.id && t.type !== "EPIC");
    const committed = spTasks.reduce((acc, t) => acc + (t.storyPoints ?? 0), 0);
    const completed = spTasks
      .filter((t) => t.status === "DONE")
      .reduce((acc, t) => acc + (t.storyPoints ?? 0), 0);
    return {
      name: sp.name.split("—")[0].trim(),
      [committedKey]: committed,
      [completedKey]: completed,
    };
  });

  // Dữ liệu Burndown thực tế cho Active Sprint dựa trên lịch sử ngày hoàn thành task
  const activeSprint = sprints.find((s) => s.status === "ACTIVE") ?? sprints[0];
  const burndownResult = useMemo(
    () => computeSprintBurndown(activeSprint, tasks),
    [activeSprint, tasks]
  );
  const burndownData = burndownResult.points;

  const burnupResult = useMemo(
    () => computeSprintBurnup(activeSprint, tasks),
    [activeSprint, tasks]
  );
  const cycleLead = useMemo(() => computeCycleAndLeadTime(tasks), [tasks]);

  // Tải file báo cáo xuống máy người dùng
  function triggerDownload(content: string, fileName: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleExportCsv() {
    const csv = exportTasksToCsv(tasks);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(csv, `lineflow-report-${dateStamp}.csv`, "text/csv;charset=utf-8;");
  }

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      projectId,
      summary: {
        totalTasks: tasks.length,
        doneTasks: doneCount,
        progressPercent,
        statusDistribution: statusData,
        memberWorkload: memberData,
        sprintVelocity: velocityData,
        activeSprintBurndown: burndownResult,
      },
      tasks: tasks.map((t) => ({
        code: t.code,
        title: t.title,
        type: t.type,
        status: t.status,
        priority: t.priority,
        storyPoints: t.storyPoints,
        assignee: t.assignee?.name ?? null,
        dueDate: t.dueDate,
        labels: t.labels,
      })),
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `lineflow-analytics-${dateStamp}.json`,
      "application/json;charset=utf-8;"
    );
  }

  function handleStopSummary() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoadingAi(false);
  }

  async function handleGenerateSummary() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoadingAi(true);
    setSummary("");
    setAiSource(null);

    try {
      const res = await fetch("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, locale }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setSummary(errData.error ?? t.common.unknownError);
        return;
      }

      const headerSource = res.headers.get("X-AI-Source");
      if (headerSource) setAiSource(headerSource);

      const reader = res.body?.getReader();
      if (!reader) {
        const text = await res.text();
        setSummary(text);
        return;
      }

      const decoder = new TextDecoder();
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setSummary(accumulated);
      }
      accumulated += decoder.decode();
      setSummary(accumulated);
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setSummary(t.common.networkError);
      }
    } finally {
      abortRef.current = null;
      setLoadingAi(false);
    }
  }

  const inProgressCount = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const urgentOpenCount = tasks.filter(
    (t) => t.priority === "URGENT" && t.status !== "DONE"
  ).length;

  return (
    <div className="space-y-6">
      {/* Thanh hành động xuất báo cáo CSV / JSON */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            {t.analytics.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {locale === "vi"
              ? "Biểu đồ Burndown được tính từ tiến độ hoàn thành thực tế từng ngày."
              : "Burndown charts are computed from daily task completion timestamps."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.common.exportCsv}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </div>

      {/* Thẻ chỉ số tổng quan dạng Bento KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.analytics.totalTasks}
          </div>
          <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 mt-1 tabular-nums">
            {tasks.length}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.enums.status.IN_PROGRESS}
          </div>
          <div className="text-2xl font-bold tracking-tight text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums">
            {inProgressCount}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.analytics.completionRate}
          </div>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {doneCount}{" "}
            <span className="text-sm font-normal text-slate-500 dark:text-zinc-400">
              ({progressPercent}%)
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-[width] duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.enums.priority.URGENT}
          </div>
          <div className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {urgentOpenCount}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Cycle Time
          </div>
          <div className="text-xl font-bold tracking-tight text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums">
            {formatDurationHours(cycleLead.avgCycleTimeHours)}
          </div>
          <div className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1">
            {t.enums.status.IN_PROGRESS} → {t.enums.status.DONE}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Lead Time
          </div>
          <div className="text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {formatDurationHours(cycleLead.avgLeadTimeHours)}
          </div>
          <div className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1">
            {t.common.create} → {t.enums.status.DONE}
          </div>
        </div>
      </div>

      {/* Khung AI Tóm tắt tiến độ */}
      <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-500/[0.07] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {t.analytics.aiSummaryTitle}
            </h3>
            {aiSource && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-indigo-300/80 dark:border-indigo-500/30 bg-indigo-100/80 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                {aiSource === "gemini" ? "Gemini 2.5 Flash" : "Demo Fallback"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {loadingAi && (
              <button
                type="button"
                onClick={handleStopSummary}
                className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
            )}
            <button
              type="button"
              disabled={loadingAi}
              onClick={handleGenerateSummary}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/25 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
            >
              {loadingAi ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  {t.analytics.generating}
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.analytics.generateSummary}
                </>
              )}
            </button>
          </div>
        </div>

        {summary ? (
          <MarkdownText
            content={summary}
            className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed"
          />
        ) : (
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {t.analytics.generateSummary}
          </p>
        )}
      </div>

      {/* Biểu đồ dạng Bento Box Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-3">
            {t.analytics.statusDistTitle}
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                >
                  {statusData.map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={PIE_COLORS[index % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-zinc-500">
            {statusData.map((s, idx) => (
              <span key={s.name} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                />
                {s.name}: {s.value}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-3">
            {t.analytics.workloadTitle}
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberData}>
                <XAxis dataKey="name" stroke="#71717a" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#71717a" fontSize={12} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="tasks" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Biểu đồ Scrum: Sprint Velocity & Sprint Burndown */}
      {(velocityData.length > 0 || burndownData.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-3">
              {t.analytics.velocityTitle} (Story Points)
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={velocityData}>
                  <XAxis dataKey="name" stroke="#71717a" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#71717a" fontSize={12} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend />
                  <Bar dataKey={committedKey} fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey={completedKey} fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-3">
              {t.analytics.burndownTitle} ({activeSprint?.name ?? t.filter.activeSprintOnly})
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={burndownData}>
                  <XAxis dataKey="day" stroke="#71717a" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#71717a" fontSize={12} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="Lý tưởng"
                    name={locale === "vi" ? "Lý tưởng" : "Ideal"}
                    stroke="#64748b"
                    strokeDasharray="4 4"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="Thực tế"
                    name={locale === "vi" ? "Thực tế" : "Actual"}
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
      {/* Biểu đồ Sprint Burnup phát hiện Scope Creep */}
      {burnupResult.points.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Sprint Burnup ({activeSprint?.name ?? t.filter.activeSprintOnly})
            </h4>
            {burnupResult.scopeIncreased && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                Scope Creep
              </span>
            )}
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={burnupResult.points}>
                <XAxis dataKey="day" stroke="#71717a" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#71717a" fontSize={12} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend />
                <Line
                  type="stepAfter"
                  dataKey="Tổng phạm vi"
                  name={locale === "vi" ? "Tổng phạm vi" : "Total Scope"}
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="Hoàn thành"
                  name={locale === "vi" ? "Hoàn thành" : "Completed"}
                  stroke="#10b981"
                  strokeWidth={2.5}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
