import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetRole, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetRole: vi.fn(),
  mockPrisma: {
    task: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    subtask: {
      findFirst: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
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

import { POST } from "@/app/api/tasks/[id]/subtasks/route";

describe("API Integration: POST /api/tasks/[id]/subtasks (Chống IDOR & Automation)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ user: { id: "user-a", name: "User A" } });
    mockGetRole.mockResolvedValue("MEMBER");
  });

  it("chặn IDOR (404) khi subtaskId không thuộc taskId hiện tại", async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-ws-a",
      status: "IN_PROGRESS",
      deletedAt: null,
      startedAt: new Date(),
      project: { workspaceId: "ws-a", workflowConfig: null, customStatuses: null },
      incomingLinks: [],
      outgoingLinks: [],
    });
    mockPrisma.subtask.findFirst.mockResolvedValue(null);

    const req = new Request("http://localhost/api/tasks/task-ws-a/subtasks", {
      method: "POST",
      body: JSON.stringify({ subtaskId: "subtask-thuoc-ws-b", completed: true }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "task-ws-a" }) });
    expect(res.status).toBe(404);
    expect(mockPrisma.subtask.update).not.toHaveBeenCalled();
  });

  it("chặn thao tác (404) nếu công việc cha đã bị xóa mềm vào Thùng rác", async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-trashed",
      status: "TODO",
      deletedAt: new Date(),
      startedAt: null,
      project: { workspaceId: "ws-a", workflowConfig: null, customStatuses: null },
      incomingLinks: [],
      outgoingLinks: [],
    });

    const req = new Request("http://localhost/api/tasks/task-trashed/subtasks", {
      method: "POST",
      body: JSON.stringify({ subtaskId: "sub-1", completed: true }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "task-trashed" }) });
    expect(res.status).toBe(404);
  });

  it("tự động chuyển Task sang COMPLETED khi 100% subtasks hợp lệ đã hoàn thành", async () => {
    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-1",
      status: "IN_PROGRESS",
      deletedAt: null,
      startedAt: new Date(),
      project: {
        workspaceId: "ws-a",
        workflowConfig: { autoDoneOnAllSubtasks: true, blockDoneIfBlocked: true },
        customStatuses: null,
      },
      incomingLinks: [],
      outgoingLinks: [],
    });
    mockPrisma.subtask.findFirst.mockResolvedValue({ id: "sub-1" });
    mockPrisma.subtask.update.mockResolvedValue({
      id: "sub-1",
      title: "Bước cuối",
      completed: true,
    });
    mockPrisma.subtask.findMany.mockResolvedValue([
      { completed: true },
      { completed: true },
    ]);
    mockPrisma.task.update.mockResolvedValue({ id: "task-1", status: "DONE" });

    const req = new Request("http://localhost/api/tasks/task-1/subtasks", {
      method: "POST",
      body: JSON.stringify({ subtaskId: "sub-1", completed: true }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "task-1" }) });
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.autoCompletedTask).toBe(true);
    expect(mockPrisma.task.update).toHaveBeenCalledTimes(1);
  });
});
