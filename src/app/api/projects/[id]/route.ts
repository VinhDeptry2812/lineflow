import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  canEditTasks,
  getUserWorkspaceRole,
  isWorkspaceAdmin,
} from "@/lib/permissions";
import { parseWorkflowConfig } from "@/lib/workflow";

// Cập nhật thông tin Dự án (ADMIN hoặc MEMBER)
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      select: { id: true, workspaceId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!canEditTasks(role)) {
      return NextResponse.json(
        { error: "Bạn không có quyền chỉnh sửa dự án" },
        { status: 403 }
      );
    }

    const { name, key, description, workflowConfig } = (await request.json()) as {
      name?: string;
      key?: string;
      description?: string | null;
      workflowConfig?: Record<string, unknown>;
    };

    const normalizedWorkflow =
      workflowConfig !== undefined ? parseWorkflowConfig(workflowConfig) : undefined;

    const updated = await prisma.project.update({
      where: { id },
      data: {
        name: name?.trim() ? name.trim() : undefined,
        key: key?.trim() ? key.trim().toUpperCase().slice(0, 5) : undefined,
        description: description !== undefined ? description?.trim() || null : undefined,
        workflowConfig: normalizedWorkflow ? (normalizedWorkflow as object) : undefined,
      },
    });

    return NextResponse.json({ project: updated });
  } catch (error) {
    console.error("Lỗi cập nhật dự án:", error);
    return NextResponse.json({ error: "Không thể cập nhật dự án" }, { status: 500 });
  }
}

// Xóa Dự án (chỉ ADMIN)
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await context.params;
    const project = await prisma.project.findUnique({
      where: { id },
      select: { id: true, workspaceId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(session.user.id, project.workspaceId);
    if (!isWorkspaceAdmin(role)) {
      return NextResponse.json(
        { error: "Chỉ quản trị viên (ADMIN) mới có quyền xóa dự án" },
        { status: 403 }
      );
    }

    await prisma.project.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lỗi xóa dự án:", error);
    return NextResponse.json({ error: "Không thể xóa dự án" }, { status: 500 });
  }
}
