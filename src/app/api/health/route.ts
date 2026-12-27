import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { hasGeminiApiKey } from "@/lib/ai";
import { buildServerTimingHeader, getOrCreateRequestId, logEvent } from "@/lib/logger";

// Endpoint kiểm tra sức khỏe Production (DB + Cloudinary + AI + Server-Timing + x-request-id)
export async function GET(request: Request) {
  const startedAt = performance.now();
  const requestId = getOrCreateRequestId(request);

  try {
    const dbStart = performance.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Math.round(performance.now() - dbStart);
    const totalMs = performance.now() - startedAt;

    return NextResponse.json(
      {
        status: "ok",
        db: "up",
        dbLatencyMs,
        cloudinaryConfigured: isCloudinaryConfigured(),
        aiConfigured: hasGeminiApiKey(),
        requestId,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "x-request-id": requestId,
          "Server-Timing": buildServerTimingHeader([
            { name: "db", durMs: dbLatencyMs },
            { name: "total", durMs: totalMs },
          ]),
        },
      }
    );
  } catch (error) {
    const totalMs = performance.now() - startedAt;
    logEvent("error", {
      event: "health_check_failed",
      requestId,
      route: "/api/health",
      statusClass: "5xx",
      durationMs: Math.round(totalMs),
      errorMessage: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        status: "degraded",
        db: "down",
        cloudinaryConfigured: isCloudinaryConfigured(),
        aiConfigured: hasGeminiApiKey(),
        requestId,
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "x-request-id": requestId,
          "Server-Timing": buildServerTimingHeader([
            { name: "total", durMs: totalMs },
          ]),
        },
      }
    );
  }
}
