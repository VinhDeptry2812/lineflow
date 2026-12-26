import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

// Schema kiểm tra dữ liệu đăng ký (hỗ trợ inviteToken tùy chọn)
const registerSchema = z.object({
  name: z.string().min(2, "Tên phải có ít nhất 2 ký tự"),
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  inviteToken: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { name, email, password, inviteToken } = parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email này đã được sử dụng" },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Kiểm tra lời mời nếu người dùng đăng ký qua link mời Workspace
    const validInvitation = inviteToken
      ? await prisma.workspaceInvitation.findFirst({
          where: {
            token: inviteToken,
            acceptedAt: null,
            expiresAt: { gt: new Date() },
          },
        })
      : null;

    const slugBase = email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "-");
    const uniqueSlug = `${slugBase}-${Date.now().toString(36)}`;

    const user = await prisma.$transaction(async (tx) => {
      if (validInvitation) {
        const created = await tx.user.create({
          data: {
            name,
            email,
            passwordHash,
            avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
            memberships: {
              create: {
                role: validInvitation.role,
                workspaceId: validInvitation.workspaceId,
              },
            },
          },
          select: { id: true, name: true, email: true },
        });

        await tx.workspaceInvitation.update({
          where: { id: validInvitation.id },
          data: { acceptedAt: new Date() },
        });

        return created;
      }

      // Tạo người dùng mới kèm Workspace cá nhân mặc định nếu không có lời mời
      return tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
          memberships: {
            create: {
              role: Role.ADMIN,
              workspace: {
                create: {
                  name: `Workspace của ${name}`,
                  slug: uniqueSlug,
                  projects: {
                    create: {
                      name: "Dự án đầu tiên",
                      key: "PRJ",
                      description: "Dự án mặc định được tạo tự động cho bạn.",
                    },
                  },
                },
              },
            },
          },
        },
        select: { id: true, name: true, email: true },
      });
    });

    return NextResponse.json(
      { user, joinedWorkspaceId: validInvitation?.workspaceId ?? null },
      { status: 201 }
    );
  } catch (error) {
    console.error("Lỗi đăng ký:", error);
    return NextResponse.json(
      { error: "Không thể tạo tài khoản, vui lòng thử lại" },
      { status: 500 }
    );
  }
}
