import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  MAX_AVATAR_SIZE_BYTES,
  uploadAvatarImage,
} from "@/lib/cloudinary";
import { checkRateLimit } from "@/lib/rate-limit";

// Tải lên ảnh đại diện trực tiếp lên Cloudinary (hoặc fallback an toàn) và lưu vào hồ sơ
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    // Giới hạn tần suất tải ảnh đại diện (tối đa 10 lần / 15 phút mỗi người dùng)
    const rate = checkRateLimit(`avatar:${session.user.id}`, 10, 15 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn đổi ảnh đại diện quá nhiều lần. Vui lòng thử lại sau." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Vui lòng chọn tệp ảnh hợp lệ" },
        { status: 400 }
      );
    }

    if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Chỉ hỗ trợ định dạng ảnh PNG, JPG, WEBP hoặc GIF" },
        { status: 400 }
      );
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ảnh đại diện vượt quá giới hạn 2MB" },
        { status: 400 }
      );
    }

    const uploaded = await uploadAvatarImage(file, session.user.id);

    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: { avatarUrl: uploaded.fileUrl },
      select: { id: true, name: true, email: true, avatarUrl: true },
    });

    return NextResponse.json({
      avatarUrl: updated.avatarUrl,
      storageMode: uploaded.storageMode,
      user: updated,
    });
  } catch (error) {
    console.error("Lỗi tải ảnh đại diện:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Không thể tải ảnh đại diện lên máy chủ",
      },
      { status: 500 }
    );
  }
}
