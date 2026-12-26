import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Lấy thông tin công khai của lời mời qua token
export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token },
      include: {
        workspace: { select: { id: true, name: true, slug: true } },
        invitedBy: { select: { name: true } },
      },
    });

    if (!invitation) {
      return NextResponse.json({ error: "Link mời không tồn tại" }, { status: 404 });
    }

    if (invitation.acceptedAt) {
      return NextResponse.json({ error: "Link mời này đã được sử dụng" }, { status: 410 });
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json({ error: "Link mời đã hết hạn" }, { status: 410 });
    }

    return NextResponse.json({
      invitation: {
        id: invitation.id,
        role: invitation.role,
        email: invitation.email,
        workspace: invitation.workspace,
        invitedByName: invitation.invitedBy.name,
        expiresAt: invitation.expiresAt,
      },
    });
  } catch (error) {
    console.error("Lỗi kiểm tra link mời:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Chấp nhận lời mời cho tài khoản đang đăng nhập
export async function POST(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập để tham gia" }, { status: 401 });
    }

    const { token } = await context.params;
    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token },
    });

    if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "Link mời không hợp lệ hoặc đã hết hạn" },
        { status: 400 }
      );
    }

    const currentUserId = session.user.id;

    // Kiểm tra xem người dùng đã là thành viên Workspace chưa
    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: currentUserId,
          workspaceId: invitation.workspaceId,
        },
      },
    });

    const claimed = await prisma.$transaction(async (tx) => {
      // Đánh dấu nguyên tử để chống race condition 2 người dùng cùng token 1 lần
      const claimResult = await tx.workspaceInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { acceptedAt: new Date() },
      });

      if (claimResult.count === 0) {
        return false;
      }

      if (!existingMember) {
        await tx.workspaceMember.create({
          data: {
            userId: currentUserId,
            workspaceId: invitation.workspaceId,
            role: invitation.role,
          },
        });
      }

      return true;
    });

    if (!claimed) {
      return NextResponse.json(
        { error: "Link mời này vừa được sử dụng hoặc đã hết hạn" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      workspaceId: invitation.workspaceId,
    });
  } catch (error) {
    console.error("Lỗi chấp nhận lời mời:", error);
    return NextResponse.json({ error: "Không thể tham gia Workspace" }, { status: 500 });
  }
}
