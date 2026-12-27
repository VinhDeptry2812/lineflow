import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sanitizeAvatarUrl } from "@/lib/security";

export interface UserPreferences {
  locale: "en" | "vi";
  theme: "light" | "dark";
  notifyOnAssigned: boolean;
  notifyOnMention: boolean;
  notifyOnStatusChanged: boolean;
}

function parsePreferences(raw: unknown): UserPreferences {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    locale: obj.locale === "vi" ? "vi" : "en",
    theme: obj.theme === "light" ? "light" : "dark",
    notifyOnAssigned: typeof obj.notifyOnAssigned === "boolean" ? obj.notifyOnAssigned : true,
    notifyOnMention: typeof obj.notifyOnMention === "boolean" ? obj.notifyOnMention : true,
    notifyOnStatusChanged:
      typeof obj.notifyOnStatusChanged === "boolean" ? obj.notifyOnStatusChanged : true,
  };
}

// Lấy thông tin Work Profile chi tiết kèm thống kê cá nhân, tùy chọn & tài khoản Social liên kết
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const userId = session.user.id;
    const [user, openTasksCount, completedTasksCount, worklogAgg] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          jobTitle: true,
          department: true,
          bio: true,
          timezone: true,
          preferences: true,
          passwordHash: true,
          accounts: {
            select: {
              provider: true,
              createdAt: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      prisma.task.count({
        where: { assigneeId: userId, deletedAt: null, completedAt: null, status: { not: "DONE" } },
      }),
      prisma.task.count({
        where: {
          assigneeId: userId,
          deletedAt: null,
          OR: [{ status: "DONE" }, { completedAt: { not: null } }],
        },
      }),
      prisma.worklog.aggregate({
        where: { userId },
        _sum: { hours: true },
      }),
    ]);

    if (!user) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản" }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        jobTitle: user.jobTitle,
        department: user.department,
        bio: user.bio,
        timezone: user.timezone,
        preferences: parsePreferences(user.preferences),
        hasPassword: Boolean(user.passwordHash),
        linkedProviders: user.accounts.map((a) => a.provider),
        stats: {
          openTasksCount,
          completedTasksCount,
          totalLoggedHours: Math.round((worklogAgg._sum.hours ?? 0) * 10) / 10,
        },
      },
    });
  } catch (error) {
    console.error("Lỗi tải hồ sơ:", error);
    return NextResponse.json({ error: "Không thể tải hồ sơ cá nhân" }, { status: 500 });
  }
}

// Cập nhật Work Profile, Preferences, Avatar và Mật khẩu
export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const {
      name,
      avatarUrl,
      jobTitle,
      department,
      bio,
      timezone,
      preferences,
      currentPassword,
      newPassword,
    } = (await request.json()) as {
      name?: string;
      avatarUrl?: string | null;
      jobTitle?: string | null;
      department?: string | null;
      bio?: string | null;
      timezone?: string;
      preferences?: Partial<UserPreferences>;
      currentPassword?: string;
      newPassword?: string;
    };

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    });

    if (!user) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản" }, { status: 404 });
    }

    let nextPasswordHash: string | undefined;
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu mới phải có ít nhất 6 ký tự" },
          { status: 400 }
        );
      }

      if (user.passwordHash) {
        if (!currentPassword) {
          return NextResponse.json(
            { error: "Vui lòng nhập mật khẩu hiện tại" },
            { status: 400 }
          );
        }
        const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isMatch) {
          return NextResponse.json(
            { error: "Mật khẩu hiện tại không chính xác" },
            { status: 400 }
          );
        }
      }

      nextPasswordHash = await bcrypt.hash(newPassword, 10);
    }

    let safeAvatarUrl: string | null | undefined = undefined;
    if (avatarUrl !== undefined) {
      try {
        if (
          typeof avatarUrl === "string" &&
          (avatarUrl.startsWith("/uploads/avatars/") || avatarUrl === user.avatarUrl)
        ) {
          safeAvatarUrl = avatarUrl;
        } else {
          safeAvatarUrl = sanitizeAvatarUrl(avatarUrl);
        }
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Đường dẫn ảnh không hợp lệ" },
          { status: 400 }
        );
      }
    }

    const mergedPrefs = preferences
      ? parsePreferences({ ...parsePreferences(user.preferences), ...preferences })
      : undefined;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: name?.trim() ? name.trim().slice(0, 80) : undefined,
        avatarUrl: safeAvatarUrl,
        jobTitle: jobTitle !== undefined ? jobTitle?.trim().slice(0, 80) || null : undefined,
        department:
          department !== undefined ? department?.trim().slice(0, 80) || null : undefined,
        bio: bio !== undefined ? bio?.trim().slice(0, 300) || null : undefined,
        timezone: timezone?.trim() ? timezone.trim().slice(0, 60) : undefined,
        preferences: mergedPrefs ? (mergedPrefs as object) : undefined,
        passwordHash: nextPasswordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        jobTitle: true,
        department: true,
        bio: true,
        timezone: true,
        preferences: true,
      },
    });

    return NextResponse.json({
      user: {
        ...updated,
        preferences: parsePreferences(updated.preferences),
        hasPassword: Boolean(nextPasswordHash || user.passwordHash),
      },
    });
  } catch (error) {
    console.error("Lỗi cập nhật hồ sơ:", error);
    return NextResponse.json({ error: "Không thể cập nhật hồ sơ" }, { status: 500 });
  }
}
