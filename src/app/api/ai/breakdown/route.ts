import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

// Schema dữ liệu có cấu trúc mà AI phải trả về
const breakdownResponseSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().describe("Tiêu đề công việc ngắn gọn, rõ ràng bằng tiếng Việt"),
        description: z.string().describe("Mô tả chi tiết cách thực hiện"),
        priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]),
        labels: z.array(z.string()).describe("1-3 nhãn phân loại như Frontend, Backend, AI, UI/UX, Docs"),
        subtasks: z.array(z.string()).describe("2-4 bước nhỏ cần làm"),
      })
    )
    .min(2)
    .max(6),
});

// Hàm tạo dữ liệu Demo Fallback khi chưa cấu hình GOOGLE_GENERATIVE_AI_API_KEY
function buildFallbackTasks(prompt: string) {
  const shortTopic = prompt.trim().slice(0, 60);
  return {
    source: "demo-fallback",
    tasks: [
      {
        title: `Phân tích yêu cầu & thiết kế dữ liệu: ${shortTopic}`,
        description: "Xác định các bảng dữ liệu, API contract và luồng xử lý chính trước khi code.",
        priority: "HIGH" as const,
        labels: ["Architecture", "Backend"],
        subtasks: [
          "Liệt kê các trường dữ liệu cần lưu",
          "Thiết kế API endpoint và kiểm tra phân quyền",
        ],
      },
      {
        title: `Xây dựng giao diện UI/UX cho ${shortTopic}`,
        description: "Thiết kế các component trực quan, hỗ trợ Responsive và trạng thái Loading/Error.",
        priority: "HIGH" as const,
        labels: ["Frontend", "UI/UX"],
        subtasks: [
          "Tạo layout và component hiển thị",
          "Kết nối trạng thái tương tác và thông báo lỗi",
        ],
      },
      {
        title: `Kiểm thử luồng end-to-end & tối ưu hiệu năng`,
        description: "Kiểm tra các trường hợp biên, phân quyền người dùng và tốc độ phản hồi.",
        priority: "MEDIUM" as const,
        labels: ["Testing", "QA"],
        subtasks: [
          "Test với vai trò Admin, Member và Viewer",
          "Kiểm tra hiển thị trên màn hình di động",
        ],
      },
    ],
  };
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Bạn cần đăng nhập" }, { status: 401 });
    }

    // Giới hạn tần suất gọi AI chia nhỏ công việc (20 lần / 10 phút / người dùng)
    const rate = checkRateLimit(`ai:breakdown:${session.user.id}`, 20, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn đang gửi yêu cầu AI quá nhanh. Vui lòng thử lại sau ít phút." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const { prompt, projectName } = (await request.json()) as {
      prompt?: string;
      projectName?: string;
    };

    if (!prompt || prompt.trim().length < 5) {
      return NextResponse.json(
        { error: "Vui lòng nhập mô tả tính năng ít nhất 5 ký tự" },
        { status: 400 }
      );
    }

    if (prompt.trim().length > 2000) {
      return NextResponse.json(
        { error: "Mô tả tính năng tối đa 2000 ký tự" },
        { status: 400 }
      );
    }

    // Nếu chưa có API key Gemini thì trả về chế độ Demo Fallback mượt mà
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(buildFallbackTasks(prompt));
    }

    const { object } = await generateObject({
      model: google("gemini-2.5-flash"),
      schema: breakdownResponseSchema,
      prompt: `Bạn là một Technical Project Manager chuyên nghiệp.
Hãy chia nhỏ yêu cầu/tính năng sau đây thành 3 đến 5 công việc (tasks) cụ thể cho dự án "${projectName ?? "SaaS"}".
Trả lời hoàn toàn bằng tiếng Việt, thực tế và có thể thực hiện ngay.

Yêu cầu của người dùng:
${prompt}`,
    });

    return NextResponse.json({
      source: "gemini",
      tasks: object.tasks,
    });
  } catch (error) {
    console.error("Lỗi AI breakdown:", error);
    return NextResponse.json(
      { error: "Không thể phân tích yêu cầu lúc này" },
      { status: 500 }
    );
  }
}
