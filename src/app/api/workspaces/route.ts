import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getUserWorkspaceRole,
  hasPermission,
} from "@/lib/permissions";
import { maskIntegrationsConfig } from "@/lib/integrations";

// Lấy danh sách Workspace, Dự án và Thành viên mà người dùng đang tham gia
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const memberships = await prisma.workspaceMember.findMany({
      where: { userId: session.user.id },
      include: {
        workspace: {
          include: {
            projects: {
              orderBy: { createdAt: "asc" },
            },
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    avatarUrl: true,
                    jobTitle: true,
                    department: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { joinedAt: "asc" },
    });

    const workspaces = memberships.map((m) => ({
      ...m.workspace,
      projects: m.workspace.projects.map(({ integrationsConfig, ...proj }) => ({
        ...proj,
        integrationsSummary: maskIntegrationsConfig(integrationsConfig),
      })),
      currentUserRole: m.role,
    }));

    return NextResponse.json({ workspaces });
  } catch (error) {
    console.error("Lỗi tải workspace:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Tạo Workspace mới hoặc Tạo Dự án mới trong Workspace
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const body = (await request.json()) as {
      type?: "workspace" | "project";
      workspaceId?: string;
      workspaceName?: string;
      name?: string;
      key?: string;
      description?: string;
    };

    // Trường hợp tạo Workspace mới hoàn toàn
    if (body.type === "workspace" || (!body.workspaceId && body.workspaceName)) {
      const wsName = (body.workspaceName ?? body.name ?? "").trim();
      if (!wsName) {
        return NextResponse.json(
          { error: "Tên Workspace không được để trống" },
          { status: 400 }
        );
      }

      const slugBase = wsName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "workspace";
      const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

      const workspace = await prisma.workspace.create({
        data: {
          name: wsName,
          slug,
          members: {
            create: {
              userId: session.user.id,
              role: Role.OWNER,
            },
          },
          projects: {
            create: {
              name: "Dự án khởi đầu",
              key: "INIT",
              description: "Dự án mặc định của Workspace mới",
            },
          },
        },
        include: {
          projects: true,
        },
      });

      return NextResponse.json({ workspace }, { status: 201 });
    }

    // Trường hợp tạo Dự án mới trong Workspace hiện có
    const { workspaceId, name, key, description } = body;
    if (!workspaceId || !name || !key) {
      return NextResponse.json(
        { error: "Thiếu thông tin workspaceId, tên hoặc mã dự án" },
        { status: 400 }
      );
    }

    const role = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!hasPermission(role, "project:create")) {
      return NextResponse.json(
        { error: "Chỉ Chủ sở hữu hoặc Quản trị viên mới có quyền tạo dự án mới" },
        { status: 403 }
      );
    }

    const project = await prisma.project.create({
      data: {
        workspaceId,
        name: name.trim(),
        key: key.trim().toUpperCase().slice(0, 5),
        description: description?.trim() || null,
      },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo workspace/dự án:", error);
    return NextResponse.json({ error: "Không thể tạo mới" }, { status: 500 });
  }
}

// Đổi tên Workspace (chỉ ADMIN)
export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { workspaceId, name } = (await request.json()) as {
      workspaceId?: string;
      name?: string;
    };

    if (!workspaceId || !name?.trim()) {
      return NextResponse.json(
        { error: "Thiếu workspaceId hoặc tên Workspace mới" },
        { status: 400 }
      );
    }

    const role = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!hasPermission(role, "workspace:settings")) {
      return NextResponse.json(
        { error: "Chỉ Chủ sở hữu hoặc Quản trị viên mới có quyền đổi tên Workspace" },
        { status: 403 }
      );
    }

    const workspace = await prisma.workspace.update({
      where: { id: workspaceId },
      data: { name: name.trim() },
    });

    return NextResponse.json({ workspace });
  } catch (error) {
    console.error("Lỗi đổi tên workspace:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Xóa toàn bộ Workspace (chỉ ADMIN, bắt buộc nhập đúng tên Workspace để xác nhận)
export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { workspaceId, confirmName } = (await request.json()) as {
      workspaceId?: string;
      confirmName?: string;
    };

    if (!workspaceId || !confirmName?.trim()) {
      return NextResponse.json(
        { error: "Thiếu mã Workspace hoặc tên xác nhận" },
        { status: 400 }
      );
    }

    const role = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!hasPermission(role, "workspace:delete")) {
      return NextResponse.json(
        { error: "Chỉ Chủ sở hữu (OWNER) mới có quyền xóa Workspace" },
        { status: 403 }
      );
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true },
    });

    if (!workspace) {
      return NextResponse.json({ error: "Không tìm thấy Workspace" }, { status: 404 });
    }

    if (confirmName.trim() !== workspace.name) {
      return NextResponse.json(
        { error: "Tên Workspace xác nhận không khớp" },
        { status: 400 }
      );
    }

    await prisma.workspace.delete({ where: { id: workspaceId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa workspace:", error);
    return NextResponse.json({ error: "Không thể xóa Workspace" }, { status: 500 });
  }
}
