import { IssueTypeValue, TaskItem, TaskPriorityValue, TaskStatusValue } from "@/types/app";

// Ký tự BOM UTF-8 giúp Microsoft Excel mở file CSV tiếng Việt không bị lỗi font
export const UTF8_BOM = "\uFEFF";

const VALID_TYPES = new Set<IssueTypeValue>(["EPIC", "STORY", "TASK", "BUG"]);
const VALID_STATUSES = new Set<TaskStatusValue>([
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "DONE",
]);
const VALID_PRIORITIES = new Set<TaskPriorityValue>([
  "URGENT",
  "HIGH",
  "MEDIUM",
  "LOW",
]);

export interface ParsedCsvTaskRow {
  title: string;
  description?: string;
  type: IssueTypeValue;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  storyPoints?: number | null;
  dueDate?: string | null;
  labels: string[];
}

export interface CsvParseResult {
  validRows: ParsedCsvTaskRow[];
  errors: { rowNumber: number; message: string }[];
}

// Escape một ô CSV theo chuẩn RFC 4180 (chống CSV formula injection cơ bản và giữ đúng dấu phẩy/ngoặc kép)
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  // Trung hòa công thức Excel độc hại bắt đầu bằng =, +, -, @
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Xuất danh sách công việc ra chuỗi CSV chuẩn UTF-8 BOM tiếng Việt
export function exportTasksToCsv(tasks: TaskItem[]): string {
  const headers = [
    "Mã",
    "Tiêu đề",
    "Loại",
    "Trạng thái",
    "Ưu tiên",
    "Điểm",
    "Người phụ trách",
    "Sprint",
    "Hạn chót",
    "Nhãn",
    "Mô tả",
  ];

  const rows = tasks.map((t) => [
    t.code,
    t.title,
    t.type,
    t.status,
    t.priority,
    t.storyPoints ?? "",
    t.assignee?.name ?? "",
    t.sprint?.name ?? "",
    t.dueDate ? t.dueDate.slice(0, 10) : "",
    (t.labels ?? []).join("; "),
    t.description ?? "",
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];

  return UTF8_BOM + lines.join("\r\n");
}

// Tạo file CSV mẫu để người dùng tải về làm khung nhập dữ liệu
export function buildSampleImportCsv(): string {
  const headers = [
    "title",
    "type",
    "status",
    "priority",
    "storyPoints",
    "dueDate",
    "labels",
    "description",
  ];
  const sampleRows = [
    [
      "Thiết kế luồng đăng nhập Google OAuth",
      "STORY",
      "TODO",
      "HIGH",
      "5",
      "2026-12-30",
      "auth; frontend",
      "Hỗ trợ liên kết tài khoản trùng email",
    ],
    [
      "Sửa lỗi hiển thị biểu đồ trên mobile",
      "BUG",
      "IN_PROGRESS",
      "URGENT",
      "3",
      "2026-12-29",
      "ui; bugfix",
      "Kiểm tra độ rộng responsive dưới 640px",
    ],
  ];
  return (
    UTF8_BOM +
    [
      headers.join(","),
      ...sampleRows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\r\n")
  );
}

// Tách chuỗi CSV chuẩn RFC 4180 (hỗ trợ dấu ngoặc kép, dấu phẩy và xuống dòng bên trong ô)
export function parseRawCsvGrid(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell.trim());
      rows.push(currentRow);
      currentRow = [];
      currentCell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell.trim());
      rows.push(currentRow);
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.length > 0));
}

// Phân tích và kiểm tra hợp lệ từng dòng công việc từ tệp CSV tải lên
export function parseTasksCsv(csvText: string): CsvParseResult {
  const grid = parseRawCsvGrid(csvText);
  if (grid.length < 2) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          message: "Tệp CSV phải có ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.",
        },
      ],
    };
  }

  // Chuẩn hóa tên cột hỗ trợ cả tiếng Anh và tiếng Việt
  const headerMap = new Map<string, number>();
  grid[0].forEach((rawCol, idx) => {
    const key = rawCol.trim().toLowerCase();
    headerMap.set(key, idx);
  });

  const getCell = (row: string[], keys: string[]): string => {
    for (const key of keys) {
      const idx = headerMap.get(key);
      if (idx !== undefined && row[idx] !== undefined) {
        return row[idx].trim();
      }
    }
    return "";
  };

  const validRows: ParsedCsvTaskRow[] = [];
  const errors: { rowNumber: number; message: string }[] = [];

  for (let i = 1; i < grid.length; i++) {
    const row = grid[i];
    const rowNumber = i + 1;

    const title = getCell(row, ["title", "tiêu đề", "tieu de", "name"]);
    if (!title || title.length < 2) {
      errors.push({
        rowNumber,
        message: "Thiếu tiêu đề công việc (tối thiểu 2 ký tự).",
      });
      continue;
    }

    const rawType = getCell(row, ["type", "loại", "loai"]).toUpperCase();
    const type: IssueTypeValue = VALID_TYPES.has(rawType as IssueTypeValue)
      ? (rawType as IssueTypeValue)
      : "TASK";

    const rawStatus = getCell(row, [
      "status",
      "trạng thái",
      "trang thai",
    ]).toUpperCase();
    const status: TaskStatusValue = VALID_STATUSES.has(
      rawStatus as TaskStatusValue
    )
      ? (rawStatus as TaskStatusValue)
      : "TODO";

    const rawPriority = getCell(row, [
      "priority",
      "ưu tiên",
      "uu tien",
    ]).toUpperCase();
    const priority: TaskPriorityValue = VALID_PRIORITIES.has(
      rawPriority as TaskPriorityValue
    )
      ? (rawPriority as TaskPriorityValue)
      : "MEDIUM";

    const rawPoints = getCell(row, ["storypoints", "points", "điểm", "diem"]);
    let storyPoints: number | null = null;
    if (rawPoints) {
      const num = Number(rawPoints);
      if (!Number.isInteger(num) || num < 0 || num > 100) {
        errors.push({
          rowNumber,
          message: `Story Points "${rawPoints}" không hợp lệ (phải là số nguyên 0–100).`,
        });
        continue;
      }
      storyPoints = num;
    }

    const rawDue = getCell(row, ["duedate", "hạn chót", "han chot", "due"]);
    let dueDate: string | null = null;
    if (rawDue) {
      const parsedDate = new Date(rawDue);
      if (Number.isNaN(parsedDate.getTime())) {
        errors.push({
          rowNumber,
          message: `Ngày hạn chót "${rawDue}" không hợp lệ (dùng YYYY-MM-DD).`,
        });
        continue;
      }
      dueDate = parsedDate.toISOString();
    }

    const rawLabels = getCell(row, ["labels", "nhãn", "nhan"]);
    const labels = rawLabels
      ? rawLabels
          .split(/[;|,]/)
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];

    const description = getCell(row, ["description", "mô tả", "mo ta"]) || undefined;

    validRows.push({
      title: title.slice(0, 200),
      description,
      type,
      status,
      priority,
      storyPoints,
      dueDate,
      labels,
    });
  }

  return { validRows, errors };
}
