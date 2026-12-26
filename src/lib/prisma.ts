import { PrismaClient } from "@prisma/client";

// Khởi tạo PrismaClient dùng chung (singleton) tránh tạo quá nhiều kết nối khi hot-reload trong Next.js
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
