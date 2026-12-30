import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetRole, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetRole: vi.fn(),
  mockPrisma: {
    task: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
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

import { GET } from "@/app/api/tasks/[id]/route";

describe("API Integration: GET /api/tasks/[id] (Tra cứu theo ID & Mã công việc LF-12 cho Deep-Link)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ user: { id: "user-1", name: "Minh" } });
    mockGetRole.mockResolvedValue("MEMBER");
  });

  it("tra cứu thành công theo mã công việc (vd: lf-12) có lọc deletedAt: null và thành viên Workspace", async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);
    mockPrisma.task.findFirst.mockResolvedValue({
      id: "task-cuid-12",
      code: "LF-12",
      title: "Thiết kế giao diện 2 cột",
      projectId: "proj-1",
      project: { id: "proj-1", workspaceId: "ws-1", name: "Core", key: "LF" },
    });

    const req = new Request("http://localhost/api/tasks/lf-12?projectId=proj-1");
    const res = await GET(req, { params: Promise.resolve({ id: "lf-12" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.task.code).toBe("LF-12");
    expect(mockPrisma.task.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          code: { equals: "lf-12", mode: "insensitive" },
          deletedAt: null,
          projectId: "proj-1",
          project: {
            workspace: {
              members: { some: { userId: "user-1" } },
            },
          },
        }),
      })
    );
  });

  it("trả về 404 khi mã công việc không tồn tại hoặc không thuộc Workspace người dùng có quyền", async () => {
    mockPrisma.task.findUnique.mockResolvedValue(null);
    mockPrisma.task.findFirst.mockResolvedValue(null);

    const req = new Request("http://localhost/api/tasks/SECRET-99");
    const res = await GET(req, { params: Promise.resolve({ id: "SECRET-99" }) });

    expect(res.status).toBe(404);
  });

  it("trả về 403 khi tìm theo id nhưng người dùng không phải thành viên Workspace", async () => {
    mockGetRole.mockResolvedValue(null);
    mockPrisma.task.findUnique.mockResolvedValue({
      id: "task-foreign-1",
      code: "OTHER-1",
      projectId: "proj-other",
      project: { id: "proj-other", workspaceId: "ws-other", name: "Other", key: "OTH" },
    });

    const req = new Request("http://localhost/api/tasks/task-foreign-1");
    const res = await GET(req, {
      params: Promise.resolve({ id: "task-foreign-1" }),
    });

    expect(res.status).toBe(403);
  });
});
