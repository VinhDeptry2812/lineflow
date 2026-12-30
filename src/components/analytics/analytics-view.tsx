"use client";

import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { MOTION } from "@/lib/motion";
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
import { AlertTriangle, Download, FileJson, Loader2, Sparkles, Users } from "lucide-react";
import {
  SprintItem,
  TaskItem,
  WorkspaceMemberItem,
} from "@/types/app";
import {
  DEFAULT_PROJECT_STATUSES,
  isCompletedStatus,
  isStartedStatus,
  ProjectStatusConfig,
  SCHEMA_COLOR_META,
} from "@/lib/project-schema";
import {
  computeMemberWorkload,
  WorkloadMetric,
  WorkloadScope,
} from "@/lib/workload";
import { cn } from "@/lib/utils";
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
  statuses?: ProjectStatusConfig[];
  members: WorkspaceMemberItem[];
}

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
  statuses = DEFAULT_PROJECT_STATUSES,
  members,
}: AnalyticsViewProps) {
  const { t, locale, getStatusLabel } = useI18n();
  const [summary, setSummary] = useState<string>("");
  const [aiSource, setAiSource] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const activeSprint = sprints.find((s) => s.status === "ACTIVE") ?? sprints[0];
  const [workloadScope, setWorkloadScope] = useState<WorkloadScope>(
    activeSprint ? "active_sprint" : "all"
  );
  const [workloadMetric, setWorkloadMetric] = useState<WorkloadMetric>("hours");
  const [capacityHours, setCapacityHours] = useState(40);
  const [capacityPoints, setCapacityPoints] = useState(20);

  // Dữ liệu phân bố trạng thái đồng bộ 100% theo Custom Statuses của dự án (+ gom mã cũ Legacy nếu có)
  const statusData = useMemo(() => {
    const knownIds = new Set(statuses.map((s) => s.id));
    const list = statuses.map((col) => ({
      name: getStatusLabel(col.id, col.label),
      value: tasks.filter((item) => item.status === col.id).length,
      color: SCHEMA_COLOR_META[col.color]?.hex ?? "#64748b",
    }));
    const legacyCount = tasks.filter((item) => !knownIds.has(item.status)).length;
    if (legacyCount > 0) {
      list.push({
        name: locale === "vi" ? "Khác (Đã xóa)" : "Other (Legacy)",
        value: legacyCount,
        color: "#94a3b8",
      });
    }
    return list;
  }, [statuses, tasks, getStatusLabel, locale]);

  const memberData = [
    ...members.map((m) => ({
      name: m.user.name.split(" ")[0],
      tasks: tasks.filter((item) => item.assigneeId === m.user.id).length,
    })),
    {
      name: t.common.unassigned,
      tasks: tasks.filter((item) => !item.assigneeId).length,
    },
  ];

  const doneCount = tasks.filter((item) =>
    isCompletedStatus(item.status, statuses)
  ).length;
  const progressPercent =
    tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const committedKey = locale === "vi" ? "Cam kết" : "Committed";
  const completedKey = locale === "vi" ? "Hoàn thành" : "Completed";

  // Dữ liệu Sprint Velocity (Story Points cam kết vs hoàn thành theo Status Category)
  const velocityData = sprints.slice(0, 6).reverse().map((sp) => {
    const spTasks = tasks.filter(
      (item) => item.sprintId === sp.id && item.type !== "EPIC"
    );
    const committed = spTasks.reduce(
      (acc, item) => acc + (item.storyPoints ?? 0),
      0
    );
    const completed = spTasks
      .filter((item) => isCompletedStatus(item.status, statuses))
      .reduce((acc, item) => acc + (item.storyPoints ?? 0), 0);
    return {
      name: sp.name.split("—")[0].trim(),
      [committedKey]: committed,
      [completedKey]: completed,
    };
  });

  // Dữ liệu Workload & Capacity theo từng thành viên
  const workloadRows = useMemo(
    () =>
      computeMemberWorkload({
        tasks,
        members,
        statuses,
        scope: workloadScope,
        activeSprintId: activeSprint?.id ?? null,
        metric: workloadMetric,
        capacityHours,
        capacityPoints,
        unassignedLabel: t.common.unassigned,
      }),
    [
      tasks,
      members,
      statuses,
      workloadScope,
      activeSprint?.id,
      workloadMetric,
      capacityHours,
      capacityPoints,
      t.common.unassigned,
    ]
  );

  // Dữ liệu Burndown thực tế cho Active Sprint dựa trên lịch sử ngày hoàn thành task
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

  const inProgressCount = tasks.filter((item) =>
    isStartedStatus(item.status, statuses)
  ).length;
  const urgentOpenCount = tasks.filter(
    (item) => item.priority === "URGENT" && !isCompletedStatus(item.status, statuses)
  ).length;

  const analyticsScopeRef = useRef<HTMLDivElement>(null);

  // Hiệu ứng GSAP đếm số KPI mượt mà (60fps) + stagger các thẻ chỉ số
  useGSAP(
    () => {
      const scope = analyticsScopeRef.current;
      if (!scope) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const cards = scope.querySelectorAll(".analytics-kpi-card");
        if (cards.length > 0) {
          gsap.from(cards, {
            y: 8,
            opacity: 0,
            duration: MOTION.base,
            stagger: MOTION.stagger,
            ease: MOTION.easeOut,
            clearProps: "transform,opacity",
          });
        }
        const counters = scope.querySelectorAll<HTMLElement>("[data-kpi-value]");
        counters.forEach((el) => {
          const target = Number(el.dataset.kpiValue ?? "0");
          if (!Number.isFinite(target) || target <= 0) return;
          const proxy = { val: 0 };
          gsap.to(proxy, {
            val: target,
            duration: MOTION.kpiCount,
            ease: MOTION.easeCount,
            onUpdate: () => {
              el.textContent = String(Math.round(proxy.val));
            },
          });
        });
      });
    },
    { scope: analyticsScopeRef, dependencies: [projectId, tasks.length, doneCount] }
  );

  const cycleDisplay =
    cycleLead.avgCycleTimeHours === null
      ? "—"
      : formatDurationHours(cycleLead.avgCycleTimeHours);
  const leadDisplay =
    cycleLead.avgLeadTimeHours === null
      ? "—"
      : formatDurationHours(cycleLead.avgLeadTimeHours);

  return (
    <div ref={analyticsScopeRef} className="space-y-6">
      {/* Thanh hành động xuất báo cáo CSV / JSON */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            {t.analytics.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {locale === "vi"
              ? "Biểu đồ Burndown và Cycle/Lead Time được tính từ dấu mốc hoàn thành thực tế."
              : "Burndown and Cycle/Lead Time are computed from actual transition timestamps."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 tactile-press cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.common.exportCsv}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 tactile-press cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </div>

      {/* Thẻ chỉ số tổng quan dạng Bento KPI Strip đồng bộ 1 ngôn ngữ màu & kích thước */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="analytics-kpi-card rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.analytics.totalTasks}
          </div>
          <div
            data-kpi-value={tasks.length}
            className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 mt-1 tabular-nums"
          >
            {tasks.length}
          </div>
        </div>

        <div className="analytics-kpi-card rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.enums.status.IN_PROGRESS}
          </div>
          <div
            data-kpi-value={inProgressCount}
            className="text-2xl font-bold tracking-tight text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums"
          >
            {inProgressCount}
          </div>
        </div>

        <div className="analytics-kpi-card rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.analytics.completionRate}
          </div>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            <span data-kpi-value={doneCount}>{doneCount}</span>{" "}
            <span className="text-sm font-normal text-slate-500 dark:text-zinc-400">
              ({progressPercent}%)
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-[width] duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="analytics-kpi-card rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {t.enums.priority.URGENT}
          </div>
          <div
            data-kpi-value={urgentOpenCount}
            className={`text-2xl font-bold tracking-tight mt-1 tabular-nums ${
              urgentOpenCount > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-900 dark:text-zinc-50"
            }`}
          >
            {urgentOpenCount}
          </div>
        </div>

        <div
          title={
            cycleLead.avgCycleTimeHours === null
              ? locale === "vi"
                ? "Chưa có công việc nào đi qua Đang làm → Hoàn thành"
                : "No tasks have completed In Progress → Done yet"
              : undefined
          }
          className="analytics-kpi-card rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Cycle Time
          </div>
          <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 mt-1 tabular-nums">
            {cycleDisplay}
          </div>
          <div className="text-micro text-slate-400 dark:text-zinc-500 mt-1">
            {t.enums.status.IN_PROGRESS} → {t.enums.status.DONE}
          </div>
        </div>

        <div
          title={
            cycleLead.avgLeadTimeHours === null
              ? locale === "vi"
                ? "Chưa có công việc nào hoàn thành"
                : "No completed tasks yet"
              : undefined
          }
          className="analytics-kpi-card rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Lead Time
          </div>
          <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 mt-1 tabular-nums">
            {leadDisplay}
          </div>
          <div className="text-micro text-slate-400 dark:text-zinc-500 mt-1">
            {t.common.create} → {t.enums.status.DONE}
          </div>
        </div>
      </div>

      {/* Khung AI Tóm tắt tiến độ */}
      <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-500/[0.06] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {t.analytics.aiSummaryTitle}
            </h3>
            {aiSource && (
              <span className="text-micro font-medium px-2 py-0.5 rounded-full border border-indigo-300/80 dark:border-indigo-500/30 bg-indigo-100/80 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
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
              className="px-3.5 py-1.5 rounded-lg btn-primary disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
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
            {locale === "vi"
              ? "Phân tích điểm nghẽn, rủi ro trễ hạn và gợi ý ưu tiên cho Sprint hiện tại bằng AI."
              : "Analyze bottlenecks, overdue risks, and sprint priorities with AI."}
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
                  {statusData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.color}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-zinc-500">
            {statusData.map((s) => (
              <span key={s.name} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: s.color }}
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
              <span className="text-micro font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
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

      {/* Bảng Workload & Capacity theo từng thành viên */}
      <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                {locale === "vi" ? "Tải công việc & Năng lực (Workload & Capacity)" : "Workload & Capacity"}
              </h4>
              <p className="text-micro text-slate-500 dark:text-zinc-400">
                {locale === "vi"
                  ? "Tính trên các công việc chưa hoàn thành để phát hiện sớm thành viên bị quá tải."
                  : "Calculated on open tasks to surface overloaded teammates early."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Chuyển phạm vi Active Sprint / Toàn dự án */}
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 p-0.5 bg-slate-50 dark:bg-[#18181b]">
              {activeSprint && (
                <button
                  type="button"
                  onClick={() => setWorkloadScope("active_sprint")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-micro font-medium cursor-pointer transition",
                    workloadScope === "active_sprint"
                      ? "bg-white dark:bg-white/10 text-indigo-700 dark:text-indigo-300 shadow-2xs"
                      : "text-slate-600 dark:text-zinc-400"
                  )}
                >
                  {locale === "vi" ? "Sprint hiện tại" : "Active Sprint"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setWorkloadScope("all")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-micro font-medium cursor-pointer transition",
                  workloadScope === "all"
                    ? "bg-white dark:bg-white/10 text-indigo-700 dark:text-indigo-300 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400"
                )}
              >
                {locale === "vi" ? "Toàn dự án" : "All Project"}
              </button>
            </div>

            {/* Chuyển đơn vị đo Giờ / Story Points */}
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 p-0.5 bg-slate-50 dark:bg-[#18181b]">
              <button
                type="button"
                onClick={() => setWorkloadMetric("hours")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-micro font-medium cursor-pointer transition",
                  workloadMetric === "hours"
                    ? "bg-white dark:bg-white/10 text-indigo-700 dark:text-indigo-300 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400"
                )}
              >
                {locale === "vi" ? "Giờ (h)" : "Hours"}
              </button>
              <button
                type="button"
                onClick={() => setWorkloadMetric("points")}
                className={cn(
                  "px-2.5 py-1 rounded-md text-micro font-medium cursor-pointer transition",
                  workloadMetric === "points"
                    ? "bg-white dark:bg-white/10 text-indigo-700 dark:text-indigo-300 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400"
                )}
              >
                Story Points
              </button>
            </div>

            {/* Ô chỉnh ngưỡng năng lực nhanh */}
            <label className="inline-flex items-center gap-1.5 text-micro text-slate-500 dark:text-zinc-400">
              <span>{locale === "vi" ? "Ngưỡng:" : "Cap:"}</span>
              <input
                type="number"
                min={1}
                max={200}
                value={workloadMetric === "hours" ? capacityHours : capacityPoints}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  if (workloadMetric === "hours") setCapacityHours(val);
                  else setCapacityPoints(val);
                }}
                className="w-14 h-7 rounded-md bg-slate-50 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 px-2 text-xs font-mono text-slate-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:border-indigo-500"
              />
              <span>{workloadMetric === "hours" ? "h" : "SP"}</span>
            </label>
          </div>
        </div>

        <div className="space-y-2.5">
          {workloadRows.map((row) => {
            const barWidth = Math.min(100, row.utilizationPercent);
            const capValue =
              workloadMetric === "hours" ? `${capacityHours}h` : `${capacityPoints} SP`;
            const currentValue =
              workloadMetric === "hours" ? `${row.totalHours}h` : `${row.totalPoints} SP`;

            return (
              <div
                key={row.userId ?? "unassigned"}
                className="rounded-lg border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#18181b]/60 px-3 py-2.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {row.userId ? (
                      <img
                        src={
                          row.avatarUrl ??
                          `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                            row.name
                          )}`
                        }
                        alt={row.name}
                        width={22}
                        height={22}
                        className="w-5.5 h-5.5 rounded-full bg-slate-200 dark:bg-zinc-800 shrink-0"
                      />
                    ) : (
                      <span className="w-5.5 h-5.5 rounded-full bg-slate-200 dark:bg-zinc-800 inline-flex items-center justify-center text-micro text-slate-500">
                        ?
                      </span>
                    )}
                    <span className="font-medium text-slate-800 dark:text-zinc-100 truncate">
                      {row.name}
                    </span>
                    <span className="text-micro text-slate-500 dark:text-zinc-400 tabular-nums">
                      {row.openTasks} {t.common.tasks}
                    </span>
                    {row.overdueTasks > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-micro px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 font-medium tabular-nums">
                        <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
                        {row.overdueTasks} {t.common.overdue}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-mono text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      {currentValue} / {capValue}
                    </span>
                    <span
                      className={cn(
                        "text-micro font-semibold px-1.5 py-0.5 rounded-full",
                        row.level === "overloaded"
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                          : row.level === "near"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      )}
                    >
                      {row.utilizationPercent}%
                      {row.level === "overloaded"
                        ? locale === "vi"
                          ? " · Quá tải"
                          : " · Overloaded"
                        : ""}
                    </span>
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      row.level === "overloaded"
                        ? "bg-rose-500"
                        : row.level === "near"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    )}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
