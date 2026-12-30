import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Thư mục build mặc định của Next.js
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Thư mục video cục bộ, đồ thị tri thức, báo cáo E2E và benchmark k6
    "demo-video/**",
    "demo-video-v2/**",
    "graphify-out/**",
    "playwright-report/**",
    "test-results/**",
    "k6/**",
  ]),
]);

export default eslintConfig;
