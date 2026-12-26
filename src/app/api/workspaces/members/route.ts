import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, isWorkspaceAdmin } from "@/lib/permissions";

// Mời thành viên mới vào Workspace theo email (chỉ ADMIN)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { workspaceId, email, role } = (await request.json()) as {
      workspaceId?: string;
      email?: string;
      role?: Role;
    };

    if (!workspaceId || !email?.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập email thành viên cần mời" },
        { status: 400 }
      );
    }

    const currentRole = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!isWorkspaceAdmin(currentRole)) {
      return NextResponse.json(
        { error: "Chỉ quản trị viên (ADMIN) mới có quyền mời thành viên" },
        { status: 403 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true, name: true, email: true, avatarUrl: true },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "Không tìm thấy người dùng với email này trong hệ thống" },
        { status: 404 }
      );
    }

    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: targetUser.id,
          workspaceId,
        },
      },
    });

    if (existingMember) {
      return NextResponse.json(
        { error: "Người dùng này đã là thành viên của Workspace" },
        { status: 409 }
      );
    }

    const assignedRole =
      role && Object.values(Role).includes(role) ? role : Role.MEMBER;

    const member = await prisma.workspaceMember.create({
      data: {
        workspaceId,
        userId: targetUser.id,
        role: assignedRole,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    console.error("Lỗi mời thành viên:", error);
    return NextResponse.json({ error: "Lỗi máy chủ khi mời thành viên" }, { status: 500 });
  }
}

// Cập nhật vai trò thành viên trong Workspace (chỉ ADMIN)
export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { workspaceId, memberId, role } = (await request.json()) as {
      workspaceId?: string;
      memberId?: string;
      role?: Role;
    };

    if (!workspaceId || !memberId || !role || !Object.values(Role).includes(role)) {
      return NextResponse.json({ error: "Dữ liệu cập nhật vai trò không hợp lệ" }, { status: 400 });
    }

    const currentRole = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!isWorkspaceAdmin(currentRole)) {
      return NextResponse.json(
        { error: "Chỉ quản trị viên (ADMIN) mới có quyền đổi vai trò" },
        { status: 403 }
      );
    }

    const target = await prisma.workspaceMember.findUnique({
      where: { id: memberId },
    });

    if (!target || target.workspaceId !== workspaceId) {
      return NextResponse.json({ error: "Không tìm thấy thành viên" }, { status: 404 });
    }

    // Ngăn hạ quyền nếu đây là ADMIN duy nhất của Workspace
    if (target.role === Role.ADMIN && role !== Role.ADMIN) {
      const adminCount = await prisma.workspaceMember.count({
        where: { workspaceId, role: Role.ADMIN },
      });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Workspace phải có ít nhất một quản trị viên (ADMIN)" },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.workspaceMember.update({
      where: { id: memberId },
      data: { role },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json({ member: updated });
  } catch (error) {
    console.error("Lỗi đổi vai trò thành viên:", error);
    return NextResponse.json({ error: "Lỗi máy chủ khi đổi vai trò" }, { status: 500 });
  }
}

// Xóa thành viên khỏi Workspace (ADMIN) hoặc tự rời Workspace (?leave=1)
export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId");
    const memberId = searchParams.get("memberId");
    const isSelfLeave = searchParams.get("leave") === "1";

    if (!workspaceId) {
      return NextResponse.json({ error: "Thiếu workspaceId" }, { status: 400 });
    }

    // Luồng thành viên tự rời Workspace
    if (isSelfLeave) {
      const selfMembership = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: session.user.id,
            workspaceId,
          },
        },
      });

      if (!selfMembership) {
        return NextResponse.json(
          { error: "Bạn không phải là thành viên của Workspace này" },
          { status: 404 }
        );
      }

      if (selfMembership.role === Role.ADMIN) {
        const adminCount = await prisma.workspaceMember.count({
          where: { workspaceId, role: Role.ADMIN },
        });
        if (adminCount <= 1) {
          return NextResponse.json(
            {
              error:
                "Bạn là quản trị viên (ADMIN) duy nhất. Hãy phân quyền ADMIN cho người khác trước khi rời hoặc xóa Workspace.",
            },
            { status: 400 }
          );
        }
      }

      await prisma.workspaceMember.delete({ where: { id: selfMembership.id } });
      return NextResponse.json({ success: true, left: true });
    }

    if (!memberId) {
      return NextResponse.json({ error: "Thiếu memberId" }, { status: 400 });
    }

    const currentRole = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!isWorkspaceAdmin(currentRole)) {
      return NextResponse.json(
        { error: "Chỉ quản trị viên (ADMIN) mới có quyền xóa thành viên" },
        { status: 403 }
      );
    }

    const target = await prisma.workspaceMember.findUnique({
      where: { id: memberId },
    });

    if (!target || target.workspaceId !== workspaceId) {
      return NextResponse.json({ error: "Không tìm thấy thành viên" }, { status: 404 });
    }

    if (target.role === Role.ADMIN) {
      const adminCount = await prisma.workspaceMember.count({
        where: { workspaceId, role: Role.ADMIN },
      });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Không thể xóa quản trị viên duy nhất của Workspace" },
          { status: 400 }
        );
      }
    }

    await prisma.workspaceMember.delete({ where: { id: memberId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa thành viên:", error);
    return NextResponse.json({ error: "Lỗi máy chủ khi xóa thành viên" }, { status: 500 });
  }
}
