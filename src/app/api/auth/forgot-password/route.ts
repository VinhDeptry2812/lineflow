import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createPasswordResetTokenPair } from "@/lib/reset-token";
import { getAppBaseUrl, sendPasswordResetEmail } from "@/lib/email";

const forgotSchema = z.object({
  email: z.string().email("Vui lòng nhập địa chỉ email hợp lệ"),
});

// Xử lý yêu cầu quên mật khẩu: tạo token SHA-256 hết hạn 30 phút và gửi email qua Resend
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`forgot-pwd:${ip}`, 5, 15 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Bạn đã gửi quá nhiều yêu cầu đặt lại mật khẩu. Vui lòng thử lại sau ít phút.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Email không hợp lệ" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });

    // Luôn trả về thông báo trung lập để không lộ email nào đã đăng ký
    const genericMessage =
      "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu (hiệu lực 30 phút).";

    if (!user) {
      return NextResponse.json({ message: genericMessage, emailSent: false });
    }

    const { rawToken, tokenHash, expiresAt } = createPasswordResetTokenPair();

    // Hủy các token cũ chưa dùng và lưu token mới
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    });

    const resetUrl = `${getAppBaseUrl(request)}/reset-password/${rawToken}`;
    const emailRes = await sendPasswordResetEmail({
      to: user.email,
      userName: user.name,
      resetUrl,
    });

    // Ở môi trường phát triển cục bộ khi chưa có RESEND_API_KEY, trả thêm link để test ngay
    const devResetUrl =
      process.env.NODE_ENV !== "production" && !emailRes.sent
        ? resetUrl
        : undefined;

    return NextResponse.json({
      message: genericMessage,
      emailSent: emailRes.sent,
      devResetUrl,
    });
  } catch (error) {
    console.error("Lỗi xử lý quên mật khẩu:", error);
    return NextResponse.json(
      { error: "Không thể xử lý yêu cầu đặt lại mật khẩu" },
      { status: 500 }
    );
  }
}
