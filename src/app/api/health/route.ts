import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

// Endpoint kiểm tra sức khỏe Production (DB + trạng thái cấu hình Cloudinary, không lộ secret)
export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        status: "ok",
        db: "up",
        dbLatencyMs: Date.now() - startedAt,
        cloudinaryConfigured: isCloudinaryConfigured(),
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Health check thất bại:", error);
    return NextResponse.json(
      {
        status: "degraded",
        db: "down",
        cloudinaryConfigured: isCloudinaryConfigured(),
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
