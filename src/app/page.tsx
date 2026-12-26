import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { WorkspaceItem } from "@/types/app";

// Component Server tải dữ liệu Workspace sau khi xác thực phiên đăng nhập
async function WorkspaceLoader() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const memberships = await prisma.workspaceMember.findMany({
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
                select: { id: true, name: true, email: true, avatarUrl: true },
              },
            },
          },
        },
      },
    },
    orderBy: { joinedAt: "asc" },
  });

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
      workspaceId: p.workspaceId,
    })),
    members: m.workspace.members.map((mem) => ({
      id: mem.id,
      role: mem.role,
      user: mem.user,
    })),
  }));

  return (
    <WorkspaceShell
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }}
      initialWorkspaces={initialWorkspaces}
    />
  );
}

// Trang chủ: Bọc trong Suspense để tương thích cơ chế Streaming / Cache Components của Next.js 16
export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0b0c10] text-zinc-400 text-sm">
          Đang tải không gian làm việc...
        </div>
      }
    >
      <WorkspaceLoader />
    </Suspense>
  );
}
