import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { recordWorkspaceAudit } from "@/lib/audit";

// Chuyển quyền Chủ sở hữu (OWNER) Workspace sang một thành viên khác (chỉ OWNER hiện tại)
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { workspaceId, targetMemberId } = (await request.json()) as {
      workspaceId?: string;
      targetMemberId?: string;
    };

    if (!workspaceId || !targetMemberId) {
      return NextResponse.json(
        { error: "Thiếu workspaceId hoặc targetMemberId" },
        { status: 400 }
      );
    }

    const currentRole = await getUserWorkspaceRole(session.user.id, workspaceId);
    if (!hasPermission(currentRole, "workspace:transfer_ownership")) {
      return NextResponse.json(
        { error: "Chỉ Chủ sở hữu (OWNER) mới có quyền chuyển giao quyền sở hữu Workspace" },
        { status: 403 }
      );
    }

    const [currentOwnerMember, targetMember] = await Promise.all([
      prisma.workspaceMember.findUnique({
        where: { userId_workspaceId: { userId: session.user.id, workspaceId } },
        include: { user: { select: { name: true, email: true } } },
      }),
      prisma.workspaceMember.findFirst({
        where: { id: targetMemberId, workspaceId },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
    ]);

    if (!currentOwnerMember || !targetMember) {
      return NextResponse.json({ error: "Không tìm thấy thành viên đích" }, { status: 404 });
    }

    if (targetMember.userId === session.user.id) {
      return NextResponse.json(
        { error: "Bạn đang là Chủ sở hữu của Workspace này" },
        { status: 400 }
      );
    }

    // Thực hiện chuyển quyền nguyên tử: nâng người đích lên OWNER, hạ người cũ xuống ADMIN
    await prisma.$transaction([
      prisma.workspaceMember.update({
        where: { id: targetMember.id },
        data: { role: Role.OWNER },
      }),
      prisma.workspaceMember.update({
        where: { id: currentOwnerMember.id },
        data: { role: Role.ADMIN },
      }),
    ]);

    await recordWorkspaceAudit({
      workspaceId,
      actorId: session.user.id,
      action: "OWNERSHIP_TRANSFERRED",
      detail: `${currentOwnerMember.user.name} đã chuyển quyền Chủ sở hữu (OWNER) cho ${targetMember.user.name} (${targetMember.user.email})`,
      metadata: {
        fromUserId: session.user.id,
        toUserId: targetMember.userId,
      },
    });

    return NextResponse.json({
      success: true,
      newOwnerName: targetMember.user.name,
    });
  } catch (error) {
    console.error("Lỗi chuyển quyền sở hữu:", error);
    return NextResponse.json(
      { error: "Không thể chuyển quyền sở hữu lúc này" },
      { status: 500 }
    );
  }
}
