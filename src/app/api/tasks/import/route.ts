import { NextResponse } from "next/server";
import { TaskPriority } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserWorkspaceRole, hasPermission } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";

const importTaskRowSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().max(4000).optional(),
  type: z.string().trim().min(1).max(32).default("TASK"),
  status: z.string().trim().min(1).max(32).default("TODO"),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  storyPoints: z.number().int().min(0).max(100).nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  labels: z.array(z.string().max(40)).max(8).optional(),
});

const importPayloadSchema = z.object({
  projectId: z.string().min(1),
  rows: z.array(importTaskRowSchema).min(1).max(100),
});

// Nhập hàng loạt công việc từ tệp CSV (tối đa 100 công việc mỗi lần, sinh mã tuần tự nguyên tử)
export async function POST(request: Request) {
  try {
    const session = await auth();
    const actorId = session?.user?.id;
    if (!actorId) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const rate = checkRateLimit(`import-csv:${actorId}`, 10, 15 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Bạn nhập CSV quá nhiều lần. Vui lòng thử lại sau." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json();
    const parsed = importPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Dữ liệu nhập CSV không hợp lệ",
        },
        { status: 400 }
      );
    }

    const { projectId, rows } = parsed.data;
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, workspaceId: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }

    const role = await getUserWorkspaceRole(actorId, project.workspaceId);
    if (!hasPermission(role, "task:import_csv")) {
      return NextResponse.json(
        { error: "Chỉ Quản lý dự án (MANAGER) trở lên mới có quyền nhập CSV" },
        { status: 403 }
      );
    }

    const createdCount = await prisma.$transaction(async (tx) => {
      // Tăng taskSequence nguyên tử cho toàn bộ batch để mã LF-xx không bao giờ trùng
      const updatedProject = await tx.project.update({
        where: { id: projectId },
        data: { taskSequence: { increment: rows.length } },
        select: { key: true, taskSequence: true },
      });

      const startSeq = updatedProject.taskSequence - rows.length + 1;

      const createdTasks = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const code = `${updatedProject.key}-${startSeq + i}`;
        const task = await tx.task.create({
          data: {
            code,
            title: row.title,
            description: row.description ?? null,
            type: row.type,
            status: row.status,
            priority: row.priority,
            storyPoints: row.storyPoints ?? null,
            dueDate: row.dueDate ? new Date(row.dueDate) : null,
            labels: row.labels ?? [],
            position: i,
            projectId,
            creatorId: actorId,
          },
          select: { id: true, code: true },
        });
        createdTasks.push(task);
      }

      await tx.activityLog.createMany({
        data: createdTasks.map((t) => ({
          action: "CREATED",
          detail: `Đã nhập công việc ${t.code} từ tệp CSV`,
          taskId: t.id,
          actorId,
        })),
      });

      return createdTasks.length;
    });

    return NextResponse.json({ createdCount }, { status: 201 });
  } catch (error) {
    console.error("Lỗi nhập CSV:", error);
    return NextResponse.json(
      { error: "Không thể nhập danh sách công việc từ CSV" },
      { status: 500 }
    );
  }
}
