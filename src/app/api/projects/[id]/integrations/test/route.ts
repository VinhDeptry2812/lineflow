import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendTestIntegrationMessage } from "@/lib/integrations";

const testSchema = z.object({
  channel: z.enum(["discord", "telegram"]),
});

// Gửi tin nhắn kiểm thử tới kênh Discord Webhook hoặc Telegram Bot đã cấu hình cho Dự án
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const rate = checkRateLimit(
      `integrations:test:${session.user.id}`,
      5,
      5 * 60_000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn gửi thử quá nhiều lần. Vui lòng thử lại sau ít phút." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const parsed = testSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Kênh kiểm thử không hợp lệ (chỉ hỗ trợ discord hoặc telegram)" },
        { status: 400 }
      );
    }

    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        workspaceId: true,
        integrationsConfig: true,
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!hasPermission(role, "project:settings")) {
      return NextResponse.json(
        { error: "Chỉ Quản lý dự án (MANAGER) trở lên mới có thể kiểm thử tích hợp" },
        { status: 403 }
      );
    }

    const result = await sendTestIntegrationMessage({
      channel: parsed.data.channel,
      rawConfig: project.integrationsConfig,
      projectName: project.name,
      actorName: session.user.name ?? "Thành viên",
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error ?? "Không thể gửi tin nhắn thử" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        parsed.data.channel === "discord"
          ? "Đã gửi tin nhắn kiểm thử tới Discord thành công!"
          : "Đã gửi tin nhắn kiểm thử tới Telegram thành công!",
    });
  } catch (error) {
    console.error("Lỗi kiểm thử tích hợp:", error);
    return NextResponse.json(
      { error: "Không thể thực hiện kiểm thử tích hợp" },
      { status: 500 }
    );
  }
}
