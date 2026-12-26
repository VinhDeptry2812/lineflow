import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Lấy danh sách thông báo của người dùng hiện tại
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: session.user.id },
        include: {
          actor: { select: { id: true, name: true, avatarUrl: true } },
          task: { select: { id: true, code: true, title: true, projectId: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.notification.count({
        where: { userId: session.user.id, isRead: false },
      }),
    ]);

    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    console.error("Lỗi tải thông báo:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Đánh dấu đã đọc một thông báo hoặc tất cả thông báo
export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const body = (await request.json()) as {
      notificationId?: string;
      markAllRead?: boolean;
    };

    if (body.markAllRead) {
      await prisma.notification.updateMany({
        where: { userId: session.user.id, isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true });
    }

    if (!body.notificationId) {
      return NextResponse.json({ error: "Thiếu notificationId" }, { status: 400 });
    }

    await prisma.notification.updateMany({
      where: { id: body.notificationId, userId: session.user.id },
      data: { isRead: true },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi cập nhật thông báo:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Xóa một thông báo cụ thể hoặc dọn toàn bộ thông báo đã đọc
export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const notificationId = searchParams.get("notificationId");
    const clearRead = searchParams.get("clearRead") === "1";

    if (clearRead) {
      const deleted = await prisma.notification.deleteMany({
        where: { userId: session.user.id, isRead: true },
      });
      return NextResponse.json({ success: true, deletedCount: deleted.count });
    }

    if (!notificationId) {
      return NextResponse.json({ error: "Thiếu notificationId" }, { status: 400 });
    }

    await prisma.notification.deleteMany({
      where: { id: notificationId, userId: session.user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa thông báo:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
