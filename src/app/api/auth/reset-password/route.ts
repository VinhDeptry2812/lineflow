import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { hashResetToken, isResetTokenValid } from "@/lib/reset-token";

const resetSchema = z.object({
  token: z.string().min(16, "Liên kết đặt lại mật khẩu không hợp lệ"),
  password: z.string().min(6, "Mật khẩu mới phải có ít nhất 6 ký tự"),
});

// Xác thực token đặt lại mật khẩu và cập nhật mật khẩu mới (chống dùng lại bằng transaction nguyên tử)
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`reset-pwd:${ip}`, 10, 15 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Quá nhiều lần thử đặt lại mật khẩu. Vui lòng thử lại sau." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const tokenHash = hashResetToken(parsed.data.token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!isResetTokenValid(record)) {
      return NextResponse.json(
        { error: "Liên kết đặt lại mật khẩu đã hết hạn hoặc không còn hợp lệ." },
        { status: 400 }
      );
    }

    const newPasswordHash = await bcrypt.hash(parsed.data.password, 10);

    const updated = await prisma.$transaction(async (tx) => {
      // Đánh dấu đã sử dụng một cách nguyên tử để chống race condition
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: record!.id,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });

      if (claimed.count === 0) return false;

      await tx.user.update({
        where: { id: record!.userId },
        data: { passwordHash: newPasswordHash },
      });
      return true;
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Liên kết đặt lại mật khẩu đã được sử dụng trước đó." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      message: "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay bây giờ.",
    });
  } catch (error) {
    console.error("Lỗi đặt lại mật khẩu:", error);
    return NextResponse.json(
      { error: "Không thể đặt lại mật khẩu" },
      { status: 500 }
    );
  }
}
