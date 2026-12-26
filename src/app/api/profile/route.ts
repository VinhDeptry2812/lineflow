import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sanitizeAvatarUrl } from "@/lib/security";

// Cập nhật hồ sơ cá nhân (tên hiển thị, avatar, đổi mật khẩu)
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
      if (!currentPassword || !user.passwordHash) {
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
      nextPasswordHash = await bcrypt.hash(newPassword, 10);
    }

    let safeAvatarUrl: string | null | undefined = undefined;
    if (avatarUrl !== undefined) {
      try {
        safeAvatarUrl = sanitizeAvatarUrl(avatarUrl);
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

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Lỗi cập nhật hồ sơ:", error);
    return NextResponse.json({ error: "Không thể cập nhật hồ sơ" }, { status: 500 });
  }
}
