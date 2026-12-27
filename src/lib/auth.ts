import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  findOrCreateOAuthUser,
  getEnabledOAuthProviders,
} from "@/lib/oauth-onboarding";

// Xây dựng danh sách nhà cung cấp đăng nhập dựa trên biến môi trường hiện có
function buildAuthProviders(): Provider[] {
  const providers: Provider[] = [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mật khẩu", type: "password" },
      },
      async authorize(credentials) {
        const rawEmail = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;

        if (!rawEmail || !password) return null;

        // Chuẩn hóa email chữ thường giống luồng đăng ký và mời thành viên
        const email = rawEmail.trim().toLowerCase();

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) return null;

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.avatarUrl,
        };
      },
    }),
  ];

  const enabled = getEnabledOAuthProviders();
  if (enabled.google) {
    providers.push(
      Google({
        clientId: process.env.AUTH_GOOGLE_ID!,
        clientSecret: process.env.AUTH_GOOGLE_SECRET!,
      })
    );
  }
  if (enabled.github) {
    providers.push(
      GitHub({
        clientId: process.env.AUTH_GITHUB_ID!,
        clientSecret: process.env.AUTH_GITHUB_SECRET!,
      })
    );
  }

  return providers;
}

// Cấu hình Auth.js v5 cho LineFlow AI (Email/Mật khẩu + Google/GitHub OAuth)
export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: buildAuthProviders(),
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!account || account.provider === "credentials") {
        return true;
      }

      // Chỉ chấp nhận Google và GitHub đã xác thực email
      if (account.provider !== "google" && account.provider !== "github") {
        return false;
      }

      if (account.provider === "google") {
        const emailVerified = (profile as { email_verified?: boolean } | undefined)
          ?.email_verified;
        if (emailVerified === false) {
          return false;
        }
      }

      const email = user.email?.trim().toLowerCase();
      if (!email || !account.providerAccountId) {
        return false;
      }

      const dbUser = await findOrCreateOAuthUser({
        provider: account.provider,
        providerAccountId: account.providerAccountId,
        email,
        name: user.name,
        avatarUrl: user.image,
      });

      // Đồng bộ ID nội bộ từ Prisma để callback jwt lưu đúng userId
      user.id = dbUser.id;
      user.name = dbUser.name;
      user.email = dbUser.email;
      user.image = dbUser.avatarUrl ?? user.image;
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
});
