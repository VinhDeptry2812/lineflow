import crypto from "crypto";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { recordWorkspaceAudit } from "@/lib/audit";
import { getAppBaseUrl, sendWorkspaceInviteEmail } from "@/lib/email";

// Lấy danh sách lời mời đang chờ của Workspace (chỉ ADMIN)
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId");
    if (!workspaceId) {
      return NextResponse.json({ error: "Thiếu workspaceId" }, { status: 400 });
    }

    const role = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!hasPermission(role, "member:manage")) {
      return NextResponse.json({ error: "Chỉ Admin mới xem được lời mời" }, { status: 403 });
    }

    const invitations = await prisma.workspaceInvitation.findMany({
      where: {
        workspaceId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        invitedBy: { select: { id: true, name: true, avatarUrl: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ invitations });
  } catch (error) {
    console.error("Lỗi lấy danh sách lời mời:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Tạo link mời tham gia Workspace có hiệu lực 7 ngày (chỉ ADMIN)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const body = (await request.json()) as {
      workspaceId?: string;
      email?: string | null;
      role?: Role;
    };

    if (!body.workspaceId) {
      return NextResponse.json({ error: "Thiếu workspaceId" }, { status: 400 });
    }

    const currentRole = await getUserWorkspaceRole(session.user.id, body.workspaceId);
    if (!hasPermission(currentRole, "member:manage")) {
      return NextResponse.json(
        { error: "Chỉ Chủ sở hữu hoặc Quản trị viên mới được tạo link mời thành viên" },
        { status: 403 }
      );
    }

    if (body.role === Role.OWNER) {
      return NextResponse.json(
        { error: "Không thể tạo link mời với vai trò OWNER" },
        { status: 400 }
      );
    }

    const token = crypto.randomBytes(20).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const normalizedEmail = body.email?.trim().toLowerCase() || null;

    const invitation = await prisma.workspaceInvitation.create({
      data: {
        token,
        email: normalizedEmail,
        role: body.role ?? Role.MEMBER,
        workspaceId: body.workspaceId,
        invitedById: session.user.id,
        expiresAt,
      },
      include: {
        invitedBy: { select: { id: true, name: true, avatarUrl: true } },
        workspace: { select: { name: true } },
      },
    });

    // Tự động gửi email mời nếu Admin có nhập email và máy chủ đã cấu hình RESEND_API_KEY
    let emailSent = false;
    if (normalizedEmail) {
      const inviteUrl = `${getAppBaseUrl(request)}/invite/${invitation.token}`;
      const roleLabels: Record<Role, string> = {
        OWNER: "Chủ sở hữu (Owner)",
        ADMIN: "Quản trị viên (Admin)",
        MANAGER: "Quản lý dự án (Manager)",
        MEMBER: "Thành viên (Member)",
        VIEWER: "Chỉ xem (Viewer)",
      };
      const emailRes = await sendWorkspaceInviteEmail({
        to: normalizedEmail,
        inviterName: invitation.invitedBy.name,
        workspaceName: invitation.workspace.name,
        roleLabel: roleLabels[invitation.role],
        inviteUrl,
      });
      emailSent = emailRes.sent;
    }

    await recordWorkspaceAudit({
      workspaceId: body.workspaceId,
      actorId: session.user.id,
      action: "INVITE_LINK_CREATED",
      detail: normalizedEmail
        ? `Đã tạo link mời cho ${normalizedEmail} (${invitation.role})`
        : `Đã tạo link mời công khai với vai trò ${invitation.role}`,
      metadata: { invitationId: invitation.id, role: invitation.role },
    });

    return NextResponse.json({ invitation, emailSent }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo link mời:", error);
    return NextResponse.json({ error: "Không thể tạo link mời" }, { status: 500 });
  }
}

// Thu hồi link mời (chỉ ADMIN)
export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const invitationId = searchParams.get("invitationId");
    if (!invitationId) {
      return NextResponse.json({ error: "Thiếu invitationId" }, { status: 400 });
    }

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { id: invitationId },
    });
    if (!invitation) {
      return NextResponse.json({ error: "Không tìm thấy lời mời" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, invitation.workspaceId);
    if (!hasPermission(role, "member:manage")) {
      return NextResponse.json({ error: "Không có quyền thu hồi lời mời" }, { status: 403 });
    }

    await prisma.workspaceInvitation.delete({ where: { id: invitationId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi thu hồi lời mời:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
