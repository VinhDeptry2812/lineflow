import { describe, expect, it } from "vitest";
import {
  DEFAULT_PROJECT_ISSUE_TYPES,
  DEFAULT_PROJECT_STATUSES,
  getIssueTypeMeta,
  getStatusMeta,
  isCompletedStatus,
  isStartedStatus,
  parseProjectIssueTypes,
  parseProjectStatuses,
  WORKFLOW_PRESETS,
} from "./project-schema";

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
});
