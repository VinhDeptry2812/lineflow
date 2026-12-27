import { NextResponse } from "next/server";
import { getEnabledOAuthProviders } from "@/lib/oauth-onboarding";

// Trả về trạng thái cấu hình các nhà cung cấp đăng nhập Social (Google / GitHub)
export async function GET() {
  const providers = getEnabledOAuthProviders();
  return NextResponse.json(providers, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
