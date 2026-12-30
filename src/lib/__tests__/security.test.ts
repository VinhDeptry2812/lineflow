import { describe, expect, it } from "vitest";
import { buildProductionCsp, sanitizeAvatarUrl } from "../security";

describe("Kiểm thử sanitizeAvatarUrl (Production Seam 2)", () => {
  it("chấp nhận URL https/http hợp lệ và trả về null khi rỗng", () => {
    expect(
      sanitizeAvatarUrl("https://res.cloudinary.com/demo/image/upload/a.png")
    ).toBe("https://res.cloudinary.com/demo/image/upload/a.png");
    expect(sanitizeAvatarUrl("http://localhost:3000/avatar.png")).toBe(
      "http://localhost:3000/avatar.png"
    );
    expect(sanitizeAvatarUrl("   ")).toBeNull();
    expect(sanitizeAvatarUrl(null)).toBeNull();
    expect(sanitizeAvatarUrl(undefined)).toBeNull();
  });

  it("từ chối các giao thức nguy hiểm (javascript:, data:, vbscript:) và chuỗi sai cú pháp", () => {
    expect(() => sanitizeAvatarUrl("javascript:alert(1)")).toThrow();
    expect(() =>
      sanitizeAvatarUrl("data:text/html,<script>alert(1)</script>")
    ).toThrow();
    expect(() => sanitizeAvatarUrl("vbscript:msgbox(1)")).toThrow();
    expect(() => sanitizeAvatarUrl("not-a-valid-url")).toThrow();
    expect(() =>
      sanitizeAvatarUrl(`https://example.com/${"a".repeat(520)}`)
    ).toThrow();
  });
});

describe("Kiểm thử buildProductionCsp (Production Seam 3)", () => {
  it("siết chặt Production CSP: loại bỏ unsafe-eval và giữ whitelist dịch vụ", () => {
    const csp = buildProductionCsp(false);

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("https://res.cloudinary.com");
    expect(csp).toContain("https://api.dicebear.com");
    expect(csp).toContain("https://accounts.google.com");
    expect(csp).toContain("https://github.com");
    expect(csp).toContain("https://lh3.googleusercontent.com");
    expect(csp).toContain("https://avatars.githubusercontent.com");
  });

  it("cho phép unsafe-eval chỉ ở chế độ development phục vụ Fast Refresh", () => {
    const devCsp = buildProductionCsp(true);
    expect(devCsp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    expect(devCsp).not.toContain("upgrade-insecure-requests");
  });
});
