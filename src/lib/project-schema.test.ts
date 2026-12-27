import { describe, expect, it } from "vitest";
import {
  buildIssueTypeSelectOptions,
  buildStatusSelectOptions,
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getCompletedStatusId,
  getIssueTypeMeta,
  getStartedStatusId,
  getStatusMeta,
  isCompletedStatus,
  isStartedStatus,
  parseProjectIssueTypes,
  parseProjectStatuses,
  WORKFLOW_PRESETS,
} from "./project-schema";
import { isTaskOverdue } from "./utils";

describe("Custom Statuses & Issue Types Engine", () => {
  it("trả về bộ mặc định khi chưa tùy biến hoặc cấu hình thiếu cột COMPLETED", () => {
    expect(parseProjectStatuses(null)).toEqual(DEFAULT_PROJECT_STATUSES);
    const invalidNoCompleted = [
      { id: "A", label: "A", color: "slate", category: "BACKLOG" },
      { id: "B", label: "B", color: "indigo", category: "STARTED" },
    ];
    expect(parseProjectStatuses(invalidNoCompleted)).toEqual(DEFAULT_PROJECT_STATUSES);
  });

  it("nhận diện đúng StatusCategory cho bộ mẫu Software Dev 6 cột", () => {
    const devPreset = WORKFLOW_PRESETS.find((p) => p.id === "software_dev")!;
    const parsed = parseProjectStatuses(devPreset.statuses);
    expect(parsed.length).toBe(6);
    expect(isStartedStatus("IN_REVIEW", parsed)).toBe(true);
    expect(isStartedStatus("QA_TEST", parsed)).toBe(true);
    expect(isCompletedStatus("DONE", parsed)).toBe(true);
    expect(isCompletedStatus("IN_REVIEW", parsed)).toBe(false);
    expect(getStatusMeta("QA_TEST", parsed).wipLimit).toBe(3);
  });

  it("luôn bảo vệ loại EPIC hệ thống và hỗ trợ Custom Issue Type", () => {
    const custom = parseProjectIssueTypes([
      { id: "RESEARCH", label: "Research", shortLabel: "RES", color: "amber" },
    ]);
    expect(custom.some((t) => t.id === "EPIC")).toBe(true);
    expect(custom.some((t) => t.id === "RESEARCH")).toBe(true);
    expect(getIssueTypeMeta("RESEARCH", custom).shortLabel).toBe("RES");
    expect(parseProjectIssueTypes(null)).toEqual(DEFAULT_PROJECT_ISSUE_TYPES);
  });

  it("chọn đúng mã COMPLETED/STARTED và hỗ trợ fallback Legacy cho dropdown", () => {
    const customStatuses = [
      { id: "IDEAS", label: "Ideas", color: "slate" as const, category: "BACKLOG" as const },
      { id: "BUILDING", label: "Building", color: "indigo" as const, category: "STARTED" as const },
      { id: "SHIPPED", label: "Shipped", color: "emerald" as const, category: "COMPLETED" as const },
    ];
    expect(getStartedStatusId(customStatuses)).toBe("BUILDING");
    expect(getCompletedStatusId(customStatuses)).toBe("SHIPPED");

    const statusOptions = buildStatusSelectOptions({
      statuses: customStatuses,
      currentStatus: "OLD_QA",
      getLabel: (_id, fb) => fb ?? _id,
      legacySuffix: "Legacy",
    });
    expect(statusOptions).toHaveLength(4);
    expect(statusOptions[3]).toMatchObject({
      value: "OLD_QA",
      label: "OLD_QA (Legacy)",
    });

    const typeOptions = buildIssueTypeSelectOptions({
      issueTypes: DEFAULT_PROJECT_ISSUE_TYPES,
      currentType: "SPIKE",
      getLabel: (_id, fb) => fb ?? _id,
      legacySuffix: "Đã xóa",
    });
    expect(typeOptions[typeOptions.length - 1]).toMatchObject({
      value: "SPIKE",
      label: "SPIKE (Đã xóa)",
      badge: "SPIK",
    });

    // Task đã ở cột thuộc nhóm COMPLETED (SHIPPED) không bị tính quá hạn
    const pastDate = "2020-01-01T00:00:00.000Z";
    expect(isTaskOverdue(pastDate, "SHIPPED", customStatuses, new Date("2026-01-01"))).toBe(false);
    expect(isTaskOverdue(pastDate, "BUILDING", customStatuses, new Date("2026-01-01"))).toBe(true);
  });
});
