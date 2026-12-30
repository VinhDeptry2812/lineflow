import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { SprintItem, TaskItem, WorkspaceItem } from "@/types/app";
import { maskIntegrationsConfig } from "@/lib/integrations";

interface HomePageProps {
  searchParams: Promise<{ project?: string }>;
}

// Component Server tải dữ liệu Workspace + Preload Tasks & Sprints của dự án mặc định
async function WorkspaceLoader({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const [resolvedParams, memberships] = await Promise.all([
    searchParams,
    prisma.workspaceMember.findMany({
      where: { userId: session.user.id },
      include: {
        workspace: {
          include: {
            projects: {
              orderBy: { createdAt: "asc" },
            },
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    avatarUrl: true,
                    jobTitle: true,
                    department: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { joinedAt: "asc" },
    }),
  ]);

  const initialWorkspaces: WorkspaceItem[] = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    currentUserRole: m.role,
    projects: m.workspace.projects.map((p) => ({
      id: p.id,
      name: p.name,
      key: p.key,
      description: p.description,
      workflowConfig: (p.workflowConfig as Record<string, unknown> | null) ?? null,
      customStatuses: (p.customStatuses as unknown[] | null) ?? null,
      customIssueTypes: (p.customIssueTypes as unknown[] | null) ?? null,
      integrationsSummary: maskIntegrationsConfig(p.integrationsConfig),
      workspaceId: p.workspaceId,
    })),
    members: m.workspace.members.map((mem) => ({
      id: mem.id,
      role: mem.role,
      user: mem.user,
    })),
  }));

  // Xác định dự án đầu tiên cần nạp sẵn dữ liệu ngay trên Server (tránh Client Waterfall)
  const requestedProjectId = resolvedParams?.project;
  const allAccessibleProjectIds = new Set(
    initialWorkspaces.flatMap((w) => w.projects.map((p) => p.id))
  );
  const initialProjectId =
    requestedProjectId && allAccessibleProjectIds.has(requestedProjectId)
      ? requestedProjectId
      : initialWorkspaces[0]?.projects[0]?.id ?? null;

  let initialTasks: TaskItem[] = [];
  let initialSprints: SprintItem[] = [];
  let initialTotalTaskCount = 0;
  let initialNextCursor: string | null = null;

  if (initialProjectId) {
    const INITIAL_PAGE_LIMIT = 150;
    const [rawTasks, totalCount, rawSprints] = await Promise.all([
      prisma.task.findMany({
        where: { projectId: initialProjectId, deletedAt: null },
        include: {
          assignee: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
          epic: { select: { id: true, code: true, title: true } },
          sprint: { select: { id: true, name: true, status: true } },
          subtasks: {
            include: {
              assignee: {
                select: { id: true, name: true, email: true, avatarUrl: true },
              },
            },
            orderBy: { createdAt: "asc" },
          },
          worklogs: { select: { hours: true } },
          outgoingLinks: {
            include: {
              targetTask: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  status: true,
                  type: true,
                },
              },
            },
          },
          incomingLinks: {
            include: {
              sourceTask: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  status: true,
                  type: true,
                },
              },
            },
          },
          _count: {
            select: { comments: true, attachments: true, epicChildren: true },
          },
        },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        take: INITIAL_PAGE_LIMIT + 1,
      }),
      prisma.task.count({
        where: { projectId: initialProjectId, deletedAt: null },
      }),
      prisma.sprint.findMany({
        where: { projectId: initialProjectId },
        orderBy: [{ createdAt: "desc" }],
        take: 50,
      }),
    ]);

    initialTotalTaskCount = totalCount;
    const hasMore = rawTasks.length > INITIAL_PAGE_LIMIT;
    const pageRows = hasMore ? rawTasks.slice(0, INITIAL_PAGE_LIMIT) : rawTasks;
    initialNextCursor = hasMore ? pageRows[pageRows.length - 1]?.id ?? null : null;

    initialTasks = pageRows.map((t) => ({
      id: t.id,
      code: t.code,
      title: t.title,
      description: t.description,
      type: t.type,
      status: t.status,
      priority: t.priority,
      storyPoints: t.storyPoints,
      estimatedHours: t.estimatedHours,
      loggedHours:
        Math.round(t.worklogs.reduce((sum, w) => sum + w.hours, 0) * 100) / 100,
      position: t.position,
      labels: t.labels,
      startDate: t.startDate ? t.startDate.toISOString() : null,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      startedAt: t.startedAt ? t.startedAt.toISOString() : null,
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      projectId: t.projectId,
      sprintId: t.sprintId,
      epicId: t.epicId,
      epic: t.epic,
      sprint: t.sprint,
      assigneeId: t.assigneeId,
      assignee: t.assignee,
      subtasks: t.subtasks.map((s) => ({
        id: s.id,
        title: s.title,
        completed: s.completed,
        taskId: s.taskId,
        assigneeId: s.assigneeId,
        assignee: s.assignee,
        dueDate: s.dueDate ? s.dueDate.toISOString() : null,
      })),
      outgoingLinks: t.outgoingLinks,
      incomingLinks: t.incomingLinks,
      _count: t._count,
    }));

    initialSprints = rawSprints.map((sp) => ({
      id: sp.id,
      name: sp.name,
      goal: sp.goal,
      status: sp.status,
      startDate: sp.startDate ? sp.startDate.toISOString() : null,
      endDate: sp.endDate ? sp.endDate.toISOString() : null,
      projectId: sp.projectId,
      createdAt: sp.createdAt.toISOString(),
    }));
  }

  return (
    <WorkspaceShell
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }}
      initialWorkspaces={initialWorkspaces}
      initialProjectId={initialProjectId}
      initialTasks={initialTasks}
      initialSprints={initialSprints}
      initialTotalTaskCount={initialTotalTaskCount}
      initialNextCursor={initialNextCursor}
    />
  );
}

// Trang chủ: Bọc trong Suspense để tương thích cơ chế Streaming / Cache Components của Next.js 16
export default function HomePage({ searchParams }: HomePageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-app-canvas text-slate-500 dark:text-zinc-400 text-sm">
          Đang tải không gian làm việc…
        </div>
      }
    >
      <WorkspaceLoader searchParams={searchParams} />
    </Suspense>
  );
}
