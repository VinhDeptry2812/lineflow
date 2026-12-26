import { NextResponse } from "next/server";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    // Giới hạn tần suất gọi AI tóm tắt (20 lần / 10 phút / người dùng)
    const rate = checkRateLimit(`ai:summary:${session.user.id}`, 20, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn đang gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ít phút." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const { projectId } = (await request.json()) as { projectId?: string };
    if (!projectId) {
      return NextResponse.json({ error: "Thiếu projectId" }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        tasks: {
          include: {
            assignee: { select: { name: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 200,
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    // Chống Cross-Tenant IDOR: xác minh người dùng là thành viên của Workspace chứa dự án
    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!role) {
      return NextResponse.json(
        { error: "Bạn không có quyền truy cập dự án này" },
        { status: 403 }
      );
    }

    const total = project.tasks.length;
    const done = project.tasks.filter((t) => t.status === "DONE").length;
    const inProgress = project.tasks.filter((t) => t.status === "IN_PROGRESS").length;
    const urgent = project.tasks.filter((t) => t.priority === "URGENT" && t.status !== "DONE");

    // Chế độ Demo Fallback nếu chưa cấu hình Gemini API Key
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      const rate = total > 0 ? Math.round((done / total) * 100) : 0;
      const summary = [
        `📊 **Tổng quan dự án "${project.name}"** (Chế độ Demo Fallback):`,
        `- Tiến độ hoàn thành hiện tại: **${done}/${total} công việc (${rate}%)**, đang thực hiện **${inProgress}** việc.`,
        urgent.length > 0
          ? `- ⚠️ **Cần ưu tiên ngay:** Có ${urgent.length} công việc mức Khẩn cấp chưa xong (${urgent.map((u) => u.code).join(", ")}).`
          : `- ✅ Không có công việc Khẩn cấp nào bị tồn đọng.`,
        `- 💡 **Gợi ý:** Tập trung hoàn tất các task đang ở cột *In Progress* trước khi kéo thêm việc mới từ *Backlog*.`,
      ].join("\n");

      return NextResponse.json({ source: "demo-fallback", summary });
    }

    const taskLines = project.tasks
      .map(
        (t) =>
          `- [${t.code}] ${t.title} | Trạng thái: ${t.status} | Ưu tiên: ${t.priority} | Phụ trách: ${t.assignee?.name ?? "Chưa giao"}`
      )
      .join("\n");

    const { text } = await generateText({
      model: google("gemini-2.5-flash"),
      prompt: `Bạn là Trợ lý Quản lý Dự án AI. Dựa vào danh sách công việc của dự án "${project.name}" dưới đây, hãy viết một bản tóm tắt ngắn gọn (3-5 gạch đầu dòng bằng tiếng Việt) nêu rõ: tỷ lệ hoàn thành, các điểm nghẽn hoặc task khẩn cấp cần chú ý, và 1 gợi ý hành động tiếp theo.\n\nDanh sách task:\n${taskLines}`,
    });

    return NextResponse.json({ source: "gemini", summary: text });
  } catch (error) {
    console.error("Lỗi AI summary:", error);
    return NextResponse.json(
      { error: "Không thể tóm tắt tiến độ lúc này" },
      { status: 500 }
    );
  }
}
