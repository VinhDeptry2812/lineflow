// Quản lý Custom Statuses (theo mô hình Status Category chuẩn Jira/Linear) & Custom Issue Types theo từng Dự án

export type StatusCategory = "BACKLOG" | "UNSTARTED" | "STARTED" | "COMPLETED";

export type SchemaColorKey =
  | "slate"
  | "amber"
  | "indigo"
  | "violet"
  | "sky"
  | "emerald"
  | "rose"
  | "orange";

export interface ProjectStatusConfig {
  id: string;
  label: string;
  color: SchemaColorKey;
  category: StatusCategory;
  wipLimit?: number | null;
}

export interface ProjectIssueTypeConfig {
  id: string;
  label: string;
  shortLabel: string;
  color: SchemaColorKey;
  template?: string;
  isSystemEpic?: boolean;
}

export const SCHEMA_COLOR_META: Record<
  SchemaColorKey,
  { dot: string; bar: string; badge: string; label: string; hex: string }
> = {
  slate: {
    dot: "bg-slate-400",
    bar: "bg-slate-500/85 text-white",
    badge:
      "bg-slate-500/15 text-slate-700 dark:text-zinc-300 border-slate-500/30",
    label: "Slate",
    hex: "#64748b",
  },
  amber: {
    dot: "bg-amber-500",
    bar: "bg-amber-500/90 text-white",
    badge:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    label: "Amber",
    hex: "#f59e0b",
  },
  indigo: {
    dot: "bg-indigo-500",
    bar: "bg-indigo-600 text-white",
    badge:
      "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    label: "Indigo",
    hex: "#6366f1",
  },
  violet: {
    dot: "bg-violet-500",
    bar: "bg-violet-600 text-white",
    badge:
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
    label: "Violet",
    hex: "#8b5cf6",
  },
  sky: {
    dot: "bg-sky-500",
    bar: "bg-sky-600 text-white",
    badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    label: "Sky",
    hex: "#0ea5e9",
  },
  emerald: {
    dot: "bg-emerald-500",
    bar: "bg-emerald-600 text-white",
    badge:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    label: "Emerald",
    hex: "#10b981",
  },
  rose: {
    dot: "bg-rose-500",
    bar: "bg-rose-600 text-white",
    badge: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    label: "Rose",
    hex: "#f43f5e",
  },
  orange: {
    dot: "bg-orange-500",
    bar: "bg-orange-500 text-white",
    badge:
      "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
    label: "Orange",
    hex: "#f97316",
  },
};

// Bộ 4 trạng thái mặc định (tương thích ngược 100% với dữ liệu hiện tại)
export const DEFAULT_PROJECT_STATUSES: ProjectStatusConfig[] = [
  { id: "BACKLOG", label: "Backlog", color: "slate", category: "BACKLOG", wipLimit: null },
  { id: "TODO", label: "To Do", color: "amber", category: "UNSTARTED", wipLimit: null },
  { id: "IN_PROGRESS", label: "In Progress", color: "indigo", category: "STARTED", wipLimit: 5 },
  { id: "DONE", label: "Done", color: "emerald", category: "COMPLETED", wipLimit: null },
];

// Bộ 4 loại công việc mặc định
export const DEFAULT_PROJECT_ISSUE_TYPES: ProjectIssueTypeConfig[] = [
  { id: "EPIC", label: "Epic", shortLabel: "EPIC", color: "violet", isSystemEpic: true },
  { id: "STORY", label: "Story", shortLabel: "STR", color: "emerald" },
  { id: "TASK", label: "Task", shortLabel: "TSK", color: "sky" },
  { id: "BUG", label: "Bug", shortLabel: "BUG", color: "rose" },
];

// 3 bộ mẫu Workflow Presets áp dụng nhanh 1 chạm
export const WORKFLOW_PRESETS: Array<{
  id: string;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  statuses: ProjectStatusConfig[];
}> = [
  {
    id: "kanban_basic",
    nameEn: "Standard Kanban (4 columns)",
    nameVi: "Kanban cơ bản (4 cột)",
    descEn: "Backlog → To Do → In Progress → Done",
    descVi: "Backlog → Cần làm → Đang làm → Hoàn thành",
    statuses: DEFAULT_PROJECT_STATUSES,
  },
  {
    id: "software_dev",
    nameEn: "Software Delivery (6 columns)",
    nameVi: "Phát triển phần mềm (6 cột)",
    descEn: "Adds Code Review & QA Testing with WIP limits",
    descVi: "Thêm Code Review & QA Testing kèm giới hạn WIP",
    statuses: [
      { id: "BACKLOG", label: "Backlog", color: "slate", category: "BACKLOG", wipLimit: null },
      { id: "TODO", label: "To Do", color: "amber", category: "UNSTARTED", wipLimit: null },
      { id: "IN_PROGRESS", label: "In Progress", color: "indigo", category: "STARTED", wipLimit: 5 },
      { id: "IN_REVIEW", label: "Code Review", color: "violet", category: "STARTED", wipLimit: 3 },
      { id: "QA_TEST", label: "QA Testing", color: "sky", category: "STARTED", wipLimit: 3 },
      { id: "DONE", label: "Done", color: "emerald", category: "COMPLETED", wipLimit: null },
    ],
  },
  {
    id: "design_content",
    nameEn: "Design & Content (4 columns)",
    nameVi: "Thiết kế & Nội dung (4 cột)",
    descEn: "Ideas → In Design → Review → Published",
    descVi: "Ý tưởng → Đang thiết kế → Duyệt → Xuất bản",
    statuses: [
      { id: "BACKLOG", label: "Ideas", color: "slate", category: "BACKLOG", wipLimit: null },
      { id: "IN_PROGRESS", label: "In Design", color: "indigo", category: "STARTED", wipLimit: 4 },
      { id: "REVIEW", label: "Review", color: "orange", category: "STARTED", wipLimit: 3 },
      { id: "DONE", label: "Published", color: "emerald", category: "COMPLETED", wipLimit: null },
    ],
  },
];

// Chuẩn hóa ID slug in hoa (chỉ A-Z, 0-9, _)
export function slugifySchemaId(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 28);
}

const VALID_COLORS = new Set<SchemaColorKey>(Object.keys(SCHEMA_COLOR_META) as SchemaColorKey[]);
const VALID_CATEGORIES = new Set<StatusCategory>(["BACKLOG", "UNSTARTED", "STARTED", "COMPLETED"]);

// Parse danh sách Status của Dự án từ cột Json Prisma (rơi về mặc định nếu null/không hợp lệ)
export function parseProjectStatuses(raw: unknown): ProjectStatusConfig[] {
  if (!Array.isArray(raw) || raw.length < 2) {
    return DEFAULT_PROJECT_STATUSES.map((s) => ({ ...s }));
  }

  const seen = new Set<string>();
  const list: ProjectStatusConfig[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = slugifySchemaId(String(obj.id ?? ""));
    const label = String(obj.label ?? "").trim().slice(0, 40);
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);

    const color = VALID_COLORS.has(obj.color as SchemaColorKey)
      ? (obj.color as SchemaColorKey)
      : "slate";
    const category = VALID_CATEGORIES.has(obj.category as StatusCategory)
      ? (obj.category as StatusCategory)
      : "UNSTARTED";
    const rawWip = obj.wipLimit;
    const wipLimit =
      typeof rawWip === "number" && Number.isFinite(rawWip) && rawWip >= 1 && rawWip <= 50
        ? Math.round(rawWip)
        : null;

    list.push({ id, label, color, category, wipLimit });
  }

  // Bảo vệ bất biến: luôn có ít nhất 2 cột và ít nhất 1 cột COMPLETED
  if (list.length < 2 || !list.some((s) => s.category === "COMPLETED")) {
    return DEFAULT_PROJECT_STATUSES.map((s) => ({ ...s }));
  }

  return list;
}

// Parse danh sách Issue Type của Dự án từ cột Json Prisma
export function parseProjectIssueTypes(raw: unknown): ProjectIssueTypeConfig[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_PROJECT_ISSUE_TYPES.map((t) => ({ ...t }));
  }

  const seen = new Set<string>();
  const list: ProjectIssueTypeConfig[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = slugifySchemaId(String(obj.id ?? ""));
    const label = String(obj.label ?? "").trim().slice(0, 40);
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);

    const shortLabel =
      String(obj.shortLabel ?? id.slice(0, 4))
        .trim()
        .toUpperCase()
        .slice(0, 5) || id.slice(0, 4);
    const color = VALID_COLORS.has(obj.color as SchemaColorKey)
      ? (obj.color as SchemaColorKey)
      : "sky";
    const template =
      typeof obj.template === "string" && obj.template.trim()
        ? obj.template.slice(0, 4000)
        : undefined;

    list.push({
      id,
      label,
      shortLabel,
      color,
      template,
      isSystemEpic: id === "EPIC",
    });
  }

  // Luôn đảm bảo có EPIC làm cấp cha
  if (!list.some((t) => t.id === "EPIC")) {
    list.unshift({ ...DEFAULT_PROJECT_ISSUE_TYPES[0] });
  }

  return list;
}

// Kiểm tra một mã trạng thái có thuộc nhóm Hoàn thành (COMPLETED) hay không
export function isCompletedStatus(
  statusId: string,
  statuses: ProjectStatusConfig[] = DEFAULT_PROJECT_STATUSES
): boolean {
  const found = statuses.find((s) => s.id === statusId);
  if (found) return found.category === "COMPLETED";
  return statusId === "DONE";
}

// Kiểm tra một mã trạng thái có thuộc nhóm Đang làm (STARTED) hay không
export function isStartedStatus(
  statusId: string,
  statuses: ProjectStatusConfig[] = DEFAULT_PROJECT_STATUSES
): boolean {
  const found = statuses.find((s) => s.id === statusId);
  if (found) return found.category === "STARTED";
  return statusId === "IN_PROGRESS";
}

// Lấy thông tin hiển thị an toàn cho 1 Status (kể cả khi gặp mã cũ)
export function getStatusMeta(
  statusId: string,
  statuses: ProjectStatusConfig[] = DEFAULT_PROJECT_STATUSES
) {
  const found = statuses.find((s) => s.id === statusId);
  const colorMeta = SCHEMA_COLOR_META[found?.color ?? "slate"];
  return {
    id: statusId,
    label: found?.label ?? statusId,
    category: found?.category ?? ("UNSTARTED" as StatusCategory),
    color: found?.color ?? ("slate" as SchemaColorKey),
    dotColor: colorMeta.dot,
    barClass: colorMeta.bar,
    badgeClass: colorMeta.badge,
    wipLimit: found?.wipLimit ?? null,
  };
}

// Lấy thông tin hiển thị an toàn cho 1 Issue Type
export function getIssueTypeMeta(
  typeId: string,
  issueTypes: ProjectIssueTypeConfig[] = DEFAULT_PROJECT_ISSUE_TYPES
) {
  const found = issueTypes.find((t) => t.id === typeId);
  const colorMeta = SCHEMA_COLOR_META[found?.color ?? "sky"];
  return {
    id: typeId,
    label: found?.label ?? typeId,
    shortLabel: found?.shortLabel ?? typeId.slice(0, 4).toUpperCase(),
    color: found?.color ?? ("sky" as SchemaColorKey),
    badgeClass: colorMeta.badge,
    template: found?.template,
    isSystemEpic: typeId === "EPIC",
  };
}

// Lấy mã trạng thái đầu tiên thuộc nhóm Hoàn thành (COMPLETED)
export function getCompletedStatusId(
  statuses: ProjectStatusConfig[] = DEFAULT_PROJECT_STATUSES
): string {
  return statuses.find((s) => s.category === "COMPLETED")?.id ?? "DONE";
}

// Lấy mã trạng thái đầu tiên thuộc nhóm Đang làm (STARTED)
export function getStartedStatusId(
  statuses: ProjectStatusConfig[] = DEFAULT_PROJECT_STATUSES
): string {
  return statuses.find((s) => s.category === "STARTED")?.id ?? "IN_PROGRESS";
}

// Tạo danh sách option cho CustomSelect của Status (tự thêm mục Legacy nếu mã hiện tại không còn trong cấu hình dự án)
export function buildStatusSelectOptions(params: {
  statuses: ProjectStatusConfig[];
  currentStatus?: string | null;
  getLabel: (statusId: string, fallbackName?: string) => string;
  legacySuffix: string;
}): Array<{ value: string; label: string; dotClass: string }> {
  const { statuses, currentStatus, getLabel, legacySuffix } = params;
  const list = statuses.length > 0 ? statuses : DEFAULT_PROJECT_STATUSES;
  const options = list.map((s) => ({
    value: s.id,
    label: getLabel(s.id, s.label),
    dotClass: SCHEMA_COLOR_META[s.color]?.dot ?? "bg-slate-400",
  }));

  if (currentStatus && !list.some((s) => s.id === currentStatus)) {
    options.push({
      value: currentStatus,
      label: `${getLabel(currentStatus, currentStatus)} (${legacySuffix})`,
      dotClass: "bg-slate-400",
    });
  }
  return options;
}

// Tạo danh sách option cho CustomSelect của Issue Type (tự thêm mục Legacy nếu mã hiện tại không còn trong cấu hình dự án)
export function buildIssueTypeSelectOptions(params: {
  issueTypes: ProjectIssueTypeConfig[];
  currentType?: string | null;
  getLabel: (typeId: string, fallbackName?: string) => string;
  legacySuffix: string;
}): Array<{ value: string; label: string; badge: string }> {
  const { issueTypes, currentType, getLabel, legacySuffix } = params;
  const list = issueTypes.length > 0 ? issueTypes : DEFAULT_PROJECT_ISSUE_TYPES;
  const options = list.map((it) => ({
    value: it.id,
    label: getLabel(it.id, it.label),
    badge: it.shortLabel,
  }));

  if (currentType && !list.some((it) => it.id === currentType)) {
    options.push({
      value: currentType,
      label: `${getLabel(currentType, currentType)} (${legacySuffix})`,
      badge: currentType.slice(0, 4).toUpperCase(),
    });
  }
  return options;
}
