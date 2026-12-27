import { PrismaClient, Role, TaskPriority, TaskStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Script tạo dữ liệu mẫu chuyên nghiệp cho LineFlow AI
async function main() {
  console.log("Bắt đầu khởi tạo dữ liệu mẫu cho LineFlow AI...");

  const passwordHash = await bcrypt.hash("Demo@123", 10);

  // 1. Tạo 3 tài khoản mẫu theo các vai trò phân quyền (kèm hồ sơ công việc)
  const admin = await prisma.user.upsert({
    where: { email: "admin@lineflow.dev" },
    update: {
      jobTitle: "Engineering Lead",
      department: "Platform & Architecture",
    },
    create: {
      name: "Minh Quân (Owner)",
      email: "admin@lineflow.dev",
      passwordHash,
      avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=AdminQuan",
      jobTitle: "Engineering Lead",
      department: "Platform & Architecture",
      bio: "Phụ trách kiến trúc hệ thống và điều phối lộ trình sản phẩm LineFlow AI.",
      timezone: "Asia/Ho_Chi_Minh",
    },
  });

  const member = await prisma.user.upsert({
    where: { email: "member@lineflow.dev" },
    update: {
      jobTitle: "Senior Frontend Engineer",
      department: "Product Engineering",
    },
    create: {
      name: "Thu Hà (Member)",
      email: "member@lineflow.dev",
      passwordHash,
      avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=ThuHa",
      jobTitle: "Senior Frontend Engineer",
      department: "Product Engineering",
      timezone: "Asia/Ho_Chi_Minh",
    },
  });

  const viewer = await prisma.user.upsert({
    where: { email: "viewer@lineflow.dev" },
    update: {
      jobTitle: "Product Stakeholder",
      department: "Operations",
    },
    create: {
      name: "Khách Xem (Viewer)",
      email: "viewer@lineflow.dev",
      passwordHash,
      avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Viewer",
      jobTitle: "Product Stakeholder",
      department: "Operations",
      timezone: "Asia/Ho_Chi_Minh",
    },
  });

  // 2. Tạo Workspace mẫu
  const workspace = await prisma.workspace.upsert({
    where: { slug: "lineflow-studio" },
    update: {},
    create: {
      name: "LineFlow Studio",
      slug: "lineflow-studio",
      members: {
        create: [
          { userId: admin.id, role: Role.OWNER },
          { userId: member.id, role: Role.MEMBER },
          { userId: viewer.id, role: Role.VIEWER },
        ],
      },
    },
  });

  // 3. Tạo 2 Dự án mẫu
  const existingProjects = await prisma.project.findMany({
    where: { workspaceId: workspace.id },
  });

  if (existingProjects.length === 0) {
    const coreProject = await prisma.project.create({
      data: {
        name: "Nền tảng SaaS Core",
        key: "LF",
        description: "Phát triển các tính năng cốt lõi cho hệ thống quản lý dự án LineFlow AI.",
        workspaceId: workspace.id,
      },
    });

    const mobileProject = await prisma.project.create({
      data: {
        name: "Ứng dụng Mobile & Thông báo",
        key: "MB",
        description: "Tối ưu trải nghiệm di động và hệ thống thông báo đẩy thời gian thực.",
        workspaceId: workspace.id,
      },
    });

    // 4. Tạo các Task mẫu cho Dự án Core
    const sampleTasks = [
      {
        code: "LF-1",
        title: "Thiết kế hệ thống phân quyền RBAC cho Workspace",
        description: "Hỗ trợ 3 vai trò ADMIN, MEMBER và VIEWER với kiểm tra quyền ở cả API và Server Actions.",
        status: TaskStatus.DONE,
        priority: TaskPriority.HIGH,
        position: 0,
        labels: ["Backend", "Security"],
        assigneeId: admin.id,
        creatorId: admin.id,
        projectId: coreProject.id,
      },
      {
        code: "LF-2",
        title: "Xây dựng Kanban Board kéo-thả mượt mà với dnd-kit",
        description: "Hỗ trợ kéo-thả giữa 4 cột và sắp xếp lại thứ tự trong cùng cột, cập nhật Optimistic UI.",
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.URGENT,
        position: 0,
        labels: ["Frontend", "UI/UX"],
        assigneeId: member.id,
        creatorId: admin.id,
        projectId: coreProject.id,
      },
      {
        code: "LF-3",
        title: "Tích hợp AI chia nhỏ công việc từ mô tả tính năng",
        description: "Kết nối Vercel AI SDK + Gemini API trả về JSON có cấu trúc gồm title, priority và subtasks.",
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.HIGH,
        position: 1,
        labels: ["AI", "Feature"],
        assigneeId: admin.id,
        creatorId: admin.id,
        projectId: coreProject.id,
      },
      {
        code: "LF-4",
        title: "Xây dựng hộp thoại lệnh nhanh Command Palette (Ctrl+K)",
        description: "Cho phép tìm kiếm task, chuyển dự án, đổi giao diện Sáng/Tối chỉ bằng bàn phím.",
        status: TaskStatus.TODO,
        priority: TaskPriority.MEDIUM,
        position: 0,
        labels: ["Frontend", "Productivity"],
        assigneeId: member.id,
        creatorId: admin.id,
        projectId: coreProject.id,
      },
      {
        code: "LF-5",
        title: "Tạo Dashboard biểu đồ tiến độ và khối lượng công việc",
        description: "Hiển thị biểu đồ phân bổ task theo trạng thái, độ ưu tiên và thành viên bằng Recharts.",
        status: TaskStatus.TODO,
        priority: TaskPriority.MEDIUM,
        position: 1,
        labels: ["Analytics", "UI/UX"],
        assigneeId: admin.id,
        creatorId: member.id,
        projectId: coreProject.id,
      },
      {
        code: "LF-6",
        title: "Viết tài liệu hướng dẫn deploy Vercel & Supabase",
        description: "Bổ sung README chi tiết kèm ảnh chụp màn hình để đính kèm vào CV.",
        status: TaskStatus.BACKLOG,
        priority: TaskPriority.LOW,
        position: 0,
        labels: ["Docs"],
        assigneeId: null,
        creatorId: admin.id,
        projectId: coreProject.id,
      },
      {
        code: "MB-1",
        title: "Tối ưu bố cục Responsive cho Kanban trên màn hình điện thoại",
        description: "Cho phép vuốt ngang giữa các cột trạng thái trên thiết bị di động.",
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH,
        position: 0,
        labels: ["Mobile", "UI/UX"],
        assigneeId: member.id,
        creatorId: admin.id,
        projectId: mobileProject.id,
      },
    ];

    for (const t of sampleTasks) {
      const created = await prisma.task.create({ data: t });
      if (t.code === "LF-2") {
        await prisma.subtask.createMany({
          data: [
            { title: "Cấu hình DndContext và SortableContext", completed: true, taskId: created.id },
            { title: "Xử lý kéo-thả giữa các cột trạng thái", completed: true, taskId: created.id },
            { title: "Đồng bộ thứ tự lên PostgreSQL qua API", completed: false, taskId: created.id },
          ],
        });
        await prisma.comment.create({
          data: {
            content: "Mình đã hoàn thiện phần giao diện thẻ kéo-thả, đang tối ưu thêm hiệu ứng mượt khi đổi cột.",
            taskId: created.id,
            authorId: member.id,
          },
        });
      }
      await prisma.activityLog.create({
        data: {
          action: "CREATED",
          detail: `Đã tạo công việc ${created.code}`,
          taskId: created.id,
          actorId: t.creatorId,
        },
      });
    }
  }

  // 5. Bổ sung Sprint & Epic mẫu nếu dự án Core chưa có Sprint (an toàn cho cả DB đã seed trước đó)
  const coreProjectForSprint = await prisma.project.findFirst({
    where: { workspaceId: workspace.id, key: "LF" },
  });

  if (coreProjectForSprint) {
    const sprintCount = await prisma.sprint.count({
      where: { projectId: coreProjectForSprint.id },
    });

    if (sprintCount === 0) {
      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const twentyOneDaysLater = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);

      const activeSprint = await prisma.sprint.create({
        data: {
          name: "Sprint 1 — Nền tảng Agile",
          goal: "Hoàn thiện luồng Kanban, AI Breakdown và Command Palette.",
          status: "ACTIVE",
          startDate: sevenDaysAgo,
          endDate: sevenDaysLater,
          projectId: coreProjectForSprint.id,
        },
      });

      await prisma.sprint.create({
        data: {
          name: "Sprint 2 — Analytics & Scale",
          goal: "Tối ưu báo cáo Burndown và triển khai thực tế.",
          status: "PLANNING",
          startDate: sevenDaysLater,
          endDate: twentyOneDaysLater,
          projectId: coreProjectForSprint.id,
        },
      });

      // Tạo 1 Epic mẫu để gom các task cốt lõi
      const existingEpic = await prisma.task.findFirst({
        where: { projectId: coreProjectForSprint.id, type: "EPIC" },
      });

      let epicId = existingEpic?.id;
      if (!epicId) {
        const taskCount = await prisma.task.count({
          where: { projectId: coreProjectForSprint.id },
        });
        const epic = await prisma.task.create({
          data: {
            code: `LF-${taskCount + 1}`,
            title: "Epic: Trải nghiệm Quản lý Dự án Chuẩn Jira",
            description: "Nhóm các tính năng cốt lõi phục vụ quản lý đội nhóm Agile.",
            type: "EPIC",
            status: TaskStatus.IN_PROGRESS,
            priority: TaskPriority.HIGH,
            storyPoints: 13,
            position: 0,
            labels: ["Core", "Agile"],
            creatorId: admin.id,
            assigneeId: admin.id,
            projectId: coreProjectForSprint.id,
          },
        });
        epicId = epic.id;
      }

      // Gán Sprint 1, Story Points, Epic và IssueType cho các task hiện có (trừ BACKLOG)
      const existingTasks = await prisma.task.findMany({
        where: { projectId: coreProjectForSprint.id, type: { not: "EPIC" } },
      });

      const pointsPool = [3, 5, 8, 3, 5];
      for (let idx = 0; idx < existingTasks.length; idx++) {
        const t = existingTasks[idx];
        const isBacklog = t.status === TaskStatus.BACKLOG;
        await prisma.task.update({
          where: { id: t.id },
          data: {
            sprintId: isBacklog ? null : activeSprint.id,
            epicId: isBacklog ? null : epicId,
            storyPoints: t.storyPoints ?? pointsPool[idx % pointsPool.length],
            type: idx === 1 ? "STORY" : idx === 3 ? "BUG" : "TASK",
          },
        });
      }
    }
  }

  // 6. Đồng bộ bộ đếm taskSequence cho toàn bộ dự án dựa trên mã task lớn nhất hiện có
  const allProjects = await prisma.project.findMany({
    select: { id: true, taskSequence: true, tasks: { select: { code: true } } },
  });

  for (const proj of allProjects) {
    let maxNumber = proj.taskSequence;
    for (const t of proj.tasks) {
      const match = /-(\d+)$/.exec(t.code);
      if (match) {
        const num = Number.parseInt(match[1], 10);
        if (!Number.isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    }
    if (maxNumber !== proj.taskSequence) {
      await prisma.project.update({
        where: { id: proj.id },
        data: { taskSequence: maxNumber },
      });
    }
  }

  console.log("Khởi tạo dữ liệu mẫu thành công!");
}

main()
  .catch((e) => {
    console.error("Lỗi khi seed dữ liệu:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
