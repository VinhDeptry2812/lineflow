import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sanitizeAvatarUrl } from "@/lib/security";

// Lấy thông tin hồ sơ chi tiết kèm trạng thái mật khẩu và các tài khoản Social đã liên kết
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        passwordHash: true,
        accounts: {
          select: {
            provider: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản" }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        hasPassword: Boolean(user.passwordHash),
        linkedProviders: user.accounts.map((a) => a.provider),
      },
    });
  } catch (error) {
    console.error("Lỗi tải hồ sơ:", error);
    return NextResponse.json({ error: "Không thể tải hồ sơ cá nhân" }, { status: 500 });
  }
}

// Cập nhật hồ sơ cá nhân (tên hiển thị, avatar, đổi hoặc đặt mật khẩu lần đầu)
export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { name, avatarUrl, currentPassword, newPassword } =
      (await request.json()) as {
        name?: string;
        avatarUrl?: string | null;
        currentPassword?: string;
        newPassword?: string;
      };

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    });

    if (!user) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản" }, { status: 404 });
    }

    let nextPasswordHash: string | undefined;
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu mới phải có ít nhất 6 ký tự" },
          { status: 400 }
        );
      }

      // Nếu tài khoản đã có mật khẩu thì bắt buộc xác thực mật khẩu hiện tại;
      // Nếu là tài khoản đăng nhập Social (passwordHash === null) thì cho phép đặt mật khẩu lần đầu
      if (user.passwordHash) {
        if (!currentPassword) {
          return NextResponse.json(
            { error: "Vui lòng nhập mật khẩu hiện tại" },
            { status: 400 }
          );
        }
        const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isMatch) {
          return NextResponse.json(
            { error: "Mật khẩu hiện tại không chính xác" },
            { status: 400 }
          );
        }
      }

      nextPasswordHash = await bcrypt.hash(newPassword, 10);
    }

    let safeAvatarUrl: string | null | undefined = undefined;
    if (avatarUrl !== undefined) {
      try {
        // Cho phép giữ nguyên ảnh đại diện đang lưu cục bộ (/uploads/...) hoặc Data URL đã upload qua server
        if (
          typeof avatarUrl === "string" &&
          (avatarUrl.startsWith("/uploads/avatars/") ||
            avatarUrl === user.avatarUrl)
        ) {
          safeAvatarUrl = avatarUrl;
        } else {
          safeAvatarUrl = sanitizeAvatarUrl(avatarUrl);
        }
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error
                ? err.message
                : "Đường dẫn ảnh đại diện không hợp lệ",
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: name?.trim() ? name.trim() : undefined,
        avatarUrl: safeAvatarUrl,
        passwordHash: nextPasswordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
      },
    });

    return NextResponse.json({
      user: {
        ...updated,
        hasPassword: Boolean(nextPasswordHash || user.passwordHash),
      },
    });
  } catch (error) {
    console.error("Lỗi cập nhật hồ sơ:", error);
    return NextResponse.json({ error: "Không thể cập nhật hồ sơ" }, { status: 500 });
  }
}
