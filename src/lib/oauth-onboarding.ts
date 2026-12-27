import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface OAuthProfileInput {
  provider: "google" | "github";
  providerAccountId: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

export interface EnabledOAuthProviders {
  google: boolean;
  github: boolean;
}

// Kiểm tra các nhà cung cấp OAuth đã được cấu hình đầy đủ biến môi trường chưa
export function getEnabledOAuthProviders(): EnabledOAuthProviders {
  const google = Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim()
  );
  const github = Boolean(
    process.env.AUTH_GITHUB_ID?.trim() && process.env.AUTH_GITHUB_SECRET?.trim()
  );
  return { google, github };
}

// Tìm hoặc tạo người dùng OAuth kèm liên kết bảng Account và tự động tạo Workspace mẫu
export async function findOrCreateOAuthUser(input: OAuthProfileInput) {
  const email = input.email.trim().toLowerCase();
  const displayName = input.name?.trim() || email.split("@")[0] || "Người dùng mới";
  const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
    displayName
  )}`;

  // 1. Kiểm tra đã có bản ghi Account khớp provider + providerAccountId chưa
  const existingAccount = await prisma.account.findUnique({
    where: {
      provider_providerAccountId: {
        provider: input.provider,
        providerAccountId: input.providerAccountId,
      },
    },
    include: { user: true },
  });

  if (existingAccount) {
    // Cập nhật ảnh đại diện nếu tài khoản trước đó chưa có ảnh
    if (!existingAccount.user.avatarUrl && input.avatarUrl) {
      await prisma.user.update({
        where: { id: existingAccount.user.id },
        data: { avatarUrl: input.avatarUrl },
      });
    }
    return existingAccount.user;
  }

  // 2. Nếu chưa có Account, kiểm tra User trùng email đã xác thực để tự động liên kết
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    await prisma.$transaction(async (tx) => {
      await tx.account.create({
        data: {
          userId: existingUser.id,
          provider: input.provider,
          providerAccountId: input.providerAccountId,
        },
      });
      if (!existingUser.avatarUrl && input.avatarUrl) {
        await tx.user.update({
          where: { id: existingUser.id },
          data: { avatarUrl: input.avatarUrl },
        });
      }
    });
    return existingUser;
  }

  // 3. Người dùng hoàn toàn mới: tạo User + Account + Workspace & Project mẫu
  const slugBase = email.split("@")[0].replace(/[^a-z0-9]/g, "-") || "workspace";
  const uniqueSlug = `${slugBase}-${Date.now().toString(36)}`;

  return prisma.user.create({
    data: {
      name: displayName,
      email,
      passwordHash: null,
      avatarUrl: input.avatarUrl || fallbackAvatar,
      accounts: {
        create: {
          provider: input.provider,
          providerAccountId: input.providerAccountId,
        },
      },
      memberships: {
        create: {
          role: Role.OWNER,
          workspace: {
            create: {
              name: `Workspace của ${displayName}`,
              slug: uniqueSlug,
              projects: {
                create: {
                  name: "Dự án đầu tiên",
                  key: "PRJ",
                  description:
                    "Dự án mặc định được khởi tạo tự động khi đăng nhập Social.",
                },
              },
            },
          },
        },
      },
    },
  });
}
