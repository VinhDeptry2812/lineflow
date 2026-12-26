import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

// Schema kiểm tra dữ liệu đăng ký (hỗ trợ inviteToken tùy chọn)
const registerSchema = z.object({
  name: z.string().min(2, "Tên phải có ít nhất 2 ký tự"),
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  inviteToken: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    // Giới hạn tần suất đăng ký theo IP (tối đa 10 lần / 15 phút) chống spam tài khoản
    const ip = getClientIp(request);
    const rate = checkRateLimit(`register:${ip}`, 10, 15 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn thao tác đăng ký quá nhiều lần. Vui lòng thử lại sau ít phút." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const name = parsed.data.name.trim();
    // Chuẩn hóa email chữ thường khớp hoàn toàn với luồng đăng nhập Auth.js
    const email = parsed.data.email.trim().toLowerCase();
    const { password, inviteToken } = parsed.data;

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
        // Khóa nguyên tử token mời để chống dùng trùng đồng thời
        const claimed = await tx.workspaceInvitation.updateMany({
          where: {
            id: validInvitation.id,
            acceptedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { acceptedAt: new Date() },
        });

        if (claimed.count > 0) {
          return tx.user.create({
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
        }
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
