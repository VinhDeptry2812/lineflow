import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditTasks, getUserWorkspaceRole, isWorkspaceAdmin } from "@/lib/permissions";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  deleteAttachmentAsset,
  uploadAttachmentFile,
} from "@/lib/cloudinary";

// Tải tệp đính kèm lên công việc (Cloudinary hoặc fallback cục bộ)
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
      include: { project: { select: { workspaceId: true } } },
    });

    if (!task) {
      return NextResponse.json({ error: "Không tìm thấy công việc" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, task.project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Vai trò Viewer không thể đính kèm tệp" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Không tìm thấy tệp tải lên" }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Tệp vượt quá giới hạn tối đa 5MB" },
        { status: 400 }
      );
    }

    const mimeType = file.type || "application/octet-stream";
    if (!ALLOWED_UPLOAD_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "Định dạng tệp chưa được hỗ trợ (hỗ trợ PNG, JPG, WEBP, GIF, PDF, DOCX, XLSX, TXT, CSV, ZIP)" },
        { status: 400 }
      );
    }

    // Làm sạch tên tệp chống ký tự điều khiển và path traversal trước khi lưu DB
    const safeFileName =
      file.name
        .replace(/[/\\]/g, "_")
        .replace(/\.\./g, ".")
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .slice(0, 180) || "attachment";

    let uploaded;
    try {
      uploaded = await uploadAttachmentFile(file, taskId);
    } catch (uploadError) {
      const msg =
        uploadError instanceof Error
          ? uploadError.message
          : "Không thể tải tệp lên";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const attachment = await prisma.attachment.create({
      data: {
        fileName: safeFileName,
        fileUrl: uploaded.fileUrl,
        fileType: mimeType,
        fileSize: file.size,
        publicId: uploaded.publicId,
        taskId,
        uploaderId: session.user.id,
      },
      include: {
        uploader: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "ATTACHED",
        detail: `Đã đính kèm tệp "${safeFileName}"`,
        taskId,
        actorId: session.user.id,
      },
    });

    return NextResponse.json(
      { attachment, storageMode: uploaded.storageMode },
      { status: 201 }
    );
  } catch (error) {
    console.error("Lỗi đính kèm tệp:", error);
    return NextResponse.json({ error: "Không thể tải tệp lên" }, { status: 500 });
  }
}

// Xóa tệp đính kèm khỏi công việc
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
    const attachmentId = searchParams.get("attachmentId");

    if (!attachmentId) {
      return NextResponse.json({ error: "Thiếu attachmentId" }, { status: 400 });
    }

    const attachment = await prisma.attachment.findUnique({
      where: { id: attachmentId },
      include: { task: { include: { project: { select: { workspaceId: true } } } } },
    });

    if (!attachment || attachment.taskId !== taskId) {
      return NextResponse.json({ error: "Không tìm thấy tệp đính kèm" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(
      session.user.id,
      attachment.task.project.workspaceId
    );
    if (attachment.uploaderId !== session.user.id && !isWorkspaceAdmin(role)) {
      return NextResponse.json(
        { error: "Chỉ người tải lên hoặc Admin mới có thể xóa tệp này" },
        { status: 403 }
      );
    }

    await deleteAttachmentAsset(
      attachment.fileUrl,
      attachment.publicId,
      attachment.fileType
    );
    await prisma.attachment.delete({ where: { id: attachmentId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa tệp đính kèm:", error);
    return NextResponse.json({ error: "Lỗi máy chủ" }, { status: 500 });
  }
}
