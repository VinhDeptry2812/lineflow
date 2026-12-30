import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetRole, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetRole: vi.fn(),
  mockPrisma: {
    project: { findUnique: vi.fn() },
    task: { findMany: vi.fn() },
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

import { PATCH } from "@/app/api/tasks/reorder/route";

describe("API Integration: PATCH /api/tasks/reorder (Workflow Guards + Cycle/Lead Time + Unblock)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ user: { id: "user-1", name: "Minh" } });
    mockGetRole.mockResolvedValue("MEMBER");
    mockPrisma.project.findUnique.mockResolvedValue({
      workspaceId: "ws-1",
      workflowConfig: {
        blockDoneIfBlocked: true,
        blockDoneIfOpenSubtasks: true,
        notifyOnUnblock: true,
      },
      customStatuses: null,
    });
  });

  it("chặn kéo sang DONE (409) khi còn Subtask chưa hoàn thành", async () => {
    mockPrisma.task.findMany.mockResolvedValue([
      {
        id: "t1",
        code: "LF-5",
        title: "Task còn subtask",
        status: "IN_PROGRESS",
        startedAt: new Date(),
        assigneeId: "user-2",
        creatorId: "user-1",
        subtasks: [{ completed: false }],
        watchers: [],
        incomingLinks: [],
        outgoingLinks: [],
      },
    ]);

    const req = new Request("http://localhost/api/tasks/reorder", {
      method: "PATCH",
      body: JSON.stringify({
        projectId: "proj-1",
        items: [{ id: "t1", status: "DONE", position: 0 }],
      }),
    });

    const res = await PATCH(req);
    const data = await res.json();
    expect(res.status).toBe(409);
    expect(data.guardBlocked).toBe(true);
    expect(data.blockedTaskCode).toBe("LF-5");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("ghi nhận startedAt, completedAt, ActivityLog và thông báo gỡ chặn khi kéo hợp lệ sang DONE", async () => {
    mockPrisma.task.findMany.mockResolvedValue([
      {
        id: "t-blocker",
        code: "LF-1",
        title: "Task chặn",
        status: "TODO",
        startedAt: null,
        assigneeId: "user-1",
        creatorId: "user-1",
        subtasks: [{ completed: true }],
        watchers: [{ userId: "user-watcher" }],
        incomingLinks: [],
        outgoingLinks: [
          {
            type: "BLOCKS",
            targetTask: {
              id: "t-wait",
              code: "LF-2",
              title: "Task đang đợi",
              status: "TODO",
              assigneeId: "user-2",
            },
          },
        ],
      },
    ]);

    const txMock = {
      task: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      activityLog: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      notification: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
      cb(txMock)
    );

    const req = new Request("http://localhost/api/tasks/reorder", {
      method: "PATCH",
      body: JSON.stringify({
        projectId: "proj-1",
        items: [{ id: "t-blocker", status: "DONE", position: 0 }],
      }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(200);

    const updateArg = txMock.task.updateMany.mock.calls[0][0];
    expect(updateArg.data.startedAt).toBeInstanceOf(Date);
    expect(updateArg.data.completedAt).toBeInstanceOf(Date);
    expect(txMock.activityLog.createMany).toHaveBeenCalledTimes(1);
    expect(txMock.notification.createMany).toHaveBeenCalledTimes(1);
    const createdNotis = txMock.notification.createMany.mock.calls[0][0].data;
    // Bao gồm thông báo đổi trạng thái cho watcher và thông báo gỡ chặn cho user-2
    expect(createdNotis.some((n: { userId: string }) => n.userId === "user-watcher")).toBe(true);
    expect(createdNotis.some((n: { userId: string; type: string }) => n.userId === "user-2" && n.type === "TASK_BLOCKED")).toBe(true);
  });
});
