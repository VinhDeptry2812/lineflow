import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetRole, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetRole: vi.fn(),
  mockPrisma: {
    task: { findMany: vi.fn() },
    sprint: { findFirst: vi.fn() },
    $transaction: vi.fn(),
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

import { POST } from "@/app/api/tasks/bulk/route";

describe("API Integration: POST /api/tasks/bulk (Xóa mềm chuẩn RBAC & Workflow Guard)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ user: { id: "mgr-1", name: "Quản lý" } });
    mockGetRole.mockResolvedValue("MANAGER");
  });

  it("bulk delete chỉ thực hiện XÓA MỀM (deletedAt + ActivityLog TRASHED), tuyệt đối không deleteMany", async () => {
    mockPrisma.task.findMany.mockResolvedValue([
      {
        id: "t1",
        code: "LF-1",
        title: "Task 1",
        status: "TODO",
        startedAt: null,
        projectId: "p1",
        project: { workspaceId: "ws-1", workflowConfig: null, customStatuses: null },
        subtasks: [],
        incomingLinks: [],
        outgoingLinks: [],
      },
    ]);

    const txMock = {
      task: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        deleteMany: vi.fn(),
      },
      activityLog: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
      cb(txMock)
    );

    const req = new Request("http://localhost/api/tasks/bulk", {
      method: "POST",
      body: JSON.stringify({ taskIds: ["t1"], action: "delete" }),
    });

    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.softDeleted).toBe(true);
    expect(txMock.task.updateMany).toHaveBeenCalledTimes(1);
    expect(txMock.task.deleteMany).not.toHaveBeenCalled();
    expect(txMock.activityLog.createMany).toHaveBeenCalledTimes(1);
  });

  it("chặn (403) vai trò MEMBER không được phép xóa hàng loạt", async () => {
    mockGetRole.mockResolvedValue("MEMBER");
    mockPrisma.task.findMany.mockResolvedValue([
      {
        id: "t1",
        code: "LF-1",
        title: "Task 1",
        status: "TODO",
        startedAt: null,
        projectId: "p1",
        project: { workspaceId: "ws-1", workflowConfig: null, customStatuses: null },
        subtasks: [],
        incomingLinks: [],
        outgoingLinks: [],
      },
    ]);

    const req = new Request("http://localhost/api/tasks/bulk", {
      method: "POST",
      body: JSON.stringify({ taskIds: ["t1"], action: "delete" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it("chặn (409) khi bulk chuyển trạng thái sang DONE nhưng còn công việc chặn chưa xong", async () => {
    mockPrisma.task.findMany.mockResolvedValue([
      {
        id: "t2",
        code: "LF-2",
        title: "Task đang bị chặn",
        status: "IN_PROGRESS",
        startedAt: new Date(),
        projectId: "p1",
        project: {
          workspaceId: "ws-1",
          workflowConfig: { blockDoneIfBlocked: true },
          customStatuses: null,
        },
        subtasks: [],
        incomingLinks: [
          {
            type: "BLOCKS",
            sourceTask: {
              id: "t-blk",
              code: "LF-9",
              title: "Blocker",
              status: "IN_PROGRESS",
            },
          },
        ],
        outgoingLinks: [],
      },
    ]);

    const req = new Request("http://localhost/api/tasks/bulk", {
      method: "POST",
      body: JSON.stringify({ taskIds: ["t2"], action: "update", status: "DONE" }),
    });

    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(409);
    expect(data.guardBlocked).toBe(true);
    expect(data.error).toContain("LF-9");
  });
});
