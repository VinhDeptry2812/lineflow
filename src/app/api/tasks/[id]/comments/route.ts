import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole, isWorkspaceAdmin } from "@/lib/permissions";
import { extractMentionedUserIds, formatMentionText } from "@/lib/mentions";
import { createCommentSchema, formatZodError } from "@/lib/validators";

// Thêm bình luận mới vào công việc (hỗ trợ thông báo @mention)
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id: taskId } = await context.params;
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: { select: { workspaceId: true } },
        watchers: { select: { userId: true } },
      },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không thể bình luận" },
        { status: 403 }
      );
    }

    const parsed = createCommentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const trimmedContent = parsed.data.content;
    const comment = await prisma.comment.create({
      data: {
        content: trimmedContent,
        taskId,
        authorId: session.user.id,
      },
      include: {
        author: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "COMMENTED",
        detail: "Đã thêm bình luận mới",
        taskId,
        actorId: session.user.id,
      },
    });

    const currentUserId = session.user.id;
    const currentUserName = session.user.name ?? "Thành viên";

    // Tạo hàng loạt thông báo cho @mention và người phụ trách (khử N+1 write query bằng createMany)
    const notificationsToCreate: Array<{
      type: NotificationType;
      title: string;
      message: string;
      userId: string;
      taskId: string;
      actorId: string;
    }> = [];

    const mentionedIds = extractMentionedUserIds(trimmedContent).filter(
      (uid) => uid !== currentUserId
    );
    const notifiedUserIds = new Set<string>();

    if (mentionedIds.length > 0) {
      const validMembers = await prisma.workspaceMember.findMany({
        where: {
          workspaceId: task.project.workspaceId,
          userId: { in: mentionedIds },
        },
        select: { userId: true },
      });

      const readablePreview = formatMentionText(trimmedContent).slice(0, 120);
      for (const m of validMembers) {
        notifiedUserIds.add(m.userId);
        notificationsToCreate.push({
          type: NotificationType.MENTIONED,
          title: `${currentUserName} đã nhắc đến bạn ở ${task.code}`,
          message: readablePreview,
          userId: m.userId,
          taskId: task.id,
          actorId: currentUserId,
        });
      }
    }

    // Thông báo cho người phụ trách task và người theo dõi (Watchers) nếu chưa nhận thông báo mention
    const commentWatchRecipients = new Set<string>();
    if (task.assigneeId) commentWatchRecipients.add(task.assigneeId);
    for (const w of task.watchers) {
      commentWatchRecipients.add(w.userId);
    }

    const commentPreview = `${currentUserName}: ${formatMentionText(trimmedContent).slice(0, 100)}`;
    for (const recipientId of commentWatchRecipients) {
      if (recipientId !== currentUserId && !notifiedUserIds.has(recipientId)) {
        notifiedUserIds.add(recipientId);
        notificationsToCreate.push({
          type: NotificationType.TASK_COMMENTED,
          title: `Bình luận mới trong ${task.code}`,
          message: commentPreview,
          userId: recipientId,
          taskId: task.id,
          actorId: currentUserId,
        });
      }
    }

    if (notificationsToCreate.length > 0) {
      await prisma.notification.createMany({ data: notificationsToCreate });
    }

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo bình luận:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Chỉnh sửa nội dung bình luận (chỉ tác giả)
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id: taskId } = await context.params;
    const { commentId, content } = (await request.json()) as {
      commentId?: string;
      content?: string;
    };

    if (!commentId || !content?.trim()) {
      return NextResponse.json({ error: "Nội dung bình luận không hợp lệ" }, { status: 400 });
    }

    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment || comment.taskId !== taskId) {
      return NextResponse.json({ error: "Không tìm thấy bình luận" }, { status: 404 });
    }

    if (comment.authorId !== session.user.id) {
      return NextResponse.json(
        { error: "Chỉ tác giả mới được sửa bình luận này" },
        { status: 403 }
      );
    }

    const updated = await prisma.comment.update({
      where: { id: commentId },
      data: { content: content.trim() },
      include: {
        author: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ comment: updated });
  } catch (error) {
    console.error("Lỗi sửa bình luận:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}

// Xóa bình luận (tác giả hoặc ADMIN)
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id: taskId } = await context.params;
    const { searchParams } = new URL(request.url);
    const commentId = searchParams.get("commentId");

    if (!commentId) {
      return NextResponse.json({ error: "Thiếu commentId" }, { status: 400 });
    }

    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: { task: { include: { project: { select: { workspaceId: true } } } } },
    });

    if (!comment || comment.taskId !== taskId) {
      return NextResponse.json({ error: "Không tìm thấy bình luận" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(
      session.user.id,
      comment.task.project.workspaceId
    );
    if (comment.authorId !== session.user.id && !isWorkspaceAdmin(role)) {
      return NextResponse.json(
        { error: "Bạn không có quyền xóa bình luận này" },
        { status: 403 }
      );
    }

    await prisma.comment.delete({ where: { id: commentId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa bình luận:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
