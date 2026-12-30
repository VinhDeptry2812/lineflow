import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetRole, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetRole: vi.fn(),
  mockPrisma: {
    project: { findUnique: vi.fn(), update: vi.fn() },
    sprint: { findMany: vi.fn() },
    task: { findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
    workspaceMember: { findMany: vi.fn() },
    notification: { create: vi.fn() },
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

import { POST } from "@/app/api/tasks/route";

describe("API Integration: POST /api/tasks (Chống Cross-Tenant IDOR & Cấp mã nguyên tử)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ user: { id: "user-1", name: "Minh" } });
    mockGetRole.mockResolvedValue("MEMBER");
    mockPrisma.project.findUnique.mockResolvedValue({
      id: "proj-1",
      key: "LF",
      workspaceId: "ws-1",
      taskSequence: 10,
      customStatuses: null,
    });
  });

  it("chặn (400) khi gán sprintId thuộc dự án khác (Cross-Project IDOR)", async () => {
    mockPrisma.sprint.findMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        projectId: "proj-1",
        task: { title: "Task thử IDOR", sprintId: "sprint-du-an-khac" },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("chặn (400) khi gán assigneeId không thuộc Workspace hiện tại", async () => {
    mockPrisma.workspaceMember.findMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        projectId: "proj-1",
        task: { title: "Task gán sai người", assigneeId: "nguoi-ngoai-ws" },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("cấp phát dải mã LF-x bằng increment nguyên tử trong transaction", async () => {
    const txMock = {
      project: {
        update: vi.fn().mockResolvedValue({ key: "LF", taskSequence: 12 }),
      },
      task: {
        count: vi.fn().mockResolvedValue(10),
        create: vi
          .fn()
          .mockResolvedValueOnce({ id: "t1", code: "LF-11", title: "Việc 1", assigneeId: null })
          .mockResolvedValueOnce({ id: "t2", code: "LF-12", title: "Việc 2", assigneeId: null }),
      },
      notification: { create: vi.fn() },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
      cb(txMock)
    );

    const req = new Request("http://localhost/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        projectId: "proj-1",
        tasks: [{ title: "Việc 1" }, { title: "Việc 2" }],
      }),
    });

    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(201);
    expect(txMock.project.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { taskSequence: { increment: 2 } },
      })
    );
    expect(data.tasks.map((t: { code: string }) => t.code)).toEqual(["LF-11", "LF-12"]);
  });
});
