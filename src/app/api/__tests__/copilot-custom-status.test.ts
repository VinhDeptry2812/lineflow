import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetRole, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetRole: vi.fn(),
  mockPrisma: {
    project: { findUnique: vi.fn() },
    task: { findFirst: vi.fn(), update: vi.fn() },
    activityLog: { create: vi.fn() },
    notification: { createMany: vi.fn() },
  },
}));

vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/permissions", async () => {
  const actual = await vi.importActual<typeof import("@/lib/permissions")>(
    "@/lib/permissions"
  );
  return { ...actual, getUserWorkspaceRole: mockGetRole };
});
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));

import { POST } from "@/app/api/ai/copilot/execute/route";

describe("API Integration: POST /api/ai/copilot/execute (Custom Statuses & Workflow Guards)", () => {
  const customStatuses = [
    { id: "BACKLOG", label: "Backlog", color: "slate", category: "BACKLOG" },
    { id: "QA_TEST", label: "QA Testing", color: "sky", category: "STARTED" },
    { id: "SHIPPED", label: "Shipped", color: "emerald", category: "COMPLETED" },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ user: { id: "user-1", name: "Minh" } });
    mockGetRole.mockResolvedValue("MEMBER");
    mockPrisma.project.findUnique.mockResolvedValue({
      id: "proj-1",
      key: "LF",
      workspaceId: "ws-1",
      customStatuses,
      workflowConfig: { blockDoneIfBlocked: true },
    });
  });

  it("chấp nhận chuyển sang Custom Status (QA_TEST) và tự động đặt startedAt", async () => {
    mockPrisma.task.findFirst.mockResolvedValue({
      id: "t1",
      code: "LF-3",
      title: "Kiểm thử tích hợp",
      status: "BACKLOG",
      startedAt: null,
      subtasks: [],
      incomingLinks: [],
      outgoingLinks: [],
    });
    mockPrisma.task.update.mockResolvedValue({
      id: "t1",
      code: "LF-3",
      title: "Kiểm thử tích hợp",
      status: "QA_TEST",
      priority: "HIGH",
      assignee: null,
    });
    mockPrisma.activityLog.create.mockResolvedValue({});

    const req = new Request("http://localhost/api/ai/copilot/execute", {
      method: "POST",
      body: JSON.stringify({
        projectId: "proj-1",
        action: "updateTaskStatus",
        payload: { taskCode: "LF-3", status: "QA_TEST" },
      }),
    });

    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.task.status).toBe("QA_TEST");
    expect(mockPrisma.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "QA_TEST",
          startedAt: expect.any(Date),
        }),
      })
    );
  });

  it("từ chối (409) khi AI cố chuyển sang Custom COMPLETED status (SHIPPED) lúc đang bị chặn", async () => {
    mockPrisma.task.findFirst.mockResolvedValue({
      id: "t1",
      code: "LF-3",
      title: "Task bị chặn",
      status: "QA_TEST",
      startedAt: new Date(),
      subtasks: [],
      incomingLinks: [
        {
          type: "BLOCKS",
          sourceTask: {
            id: "t-blk",
            code: "LF-1",
            title: "Blocker chưa xong",
            status: "QA_TEST",
          },
        },
      ],
      outgoingLinks: [],
    });

    const req = new Request("http://localhost/api/ai/copilot/execute", {
      method: "POST",
      body: JSON.stringify({
        projectId: "proj-1",
        action: "updateTaskStatus",
        payload: { taskCode: "LF-3", status: "SHIPPED" },
      }),
    });

    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(409);
    expect(data.guardBlocked).toBe(true);
    expect(mockPrisma.task.update).not.toHaveBeenCalled();
  });
});
