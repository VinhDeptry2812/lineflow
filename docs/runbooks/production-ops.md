# Runbook Vận hành Production — LineFlow AI

## Ngưỡng quyết định Rollout / Rollback

| Chỉ số | Green (Đạt) | Yellow (Theo dõi) | Red (Rollback ngay) |
|---|---|---|---|
| Tỷ lệ lỗi HTTP (`http_req_failed`) | `< 1%` | `1% – 2%` | `> 2%` hoặc `> 2x` baseline |
| Độ trễ p95 API (`http_req_duration`) | `< 800ms` (Local) / `< 1500ms` (Prod) | Tăng `20% – 50%` so với baseline | Tăng `> 50%` hoặc `/api/health` trả `503` |
| Lỗi JS Client | 0 loại lỗi mới | `< 0.1%` phiên | `> 0.1%` phiên hoặc lỗi trắng trang |

---

## 1. Runbook: `/api/health` trả `503` hoặc DB Latency tăng đột biến
- **Ý nghĩa:** Kết nối Render PostgreSQL (`lineflow-db`) bị nghẽn pool, tạm ngủ hoặc sai biến `DATABASE_URL`.
- **Kiểm tra đầu tiên:** Gọi `GET https://lineflow-chi.vercel.app/api/health`, đọc `dbLatencyMs`, `Server-Timing` và `x-request-id`; đối chiếu log Vercel theo `x-request-id`.
- **Hành động:** Kiểm tra trạng thái dịch vụ `lineflow-db` trên Render Dashboard; nếu do deploy mới gây lỗi schema/query, chạy rollback ngay trên Vercel (`vercel rollback`).

## 2. Runbook: AI Copilot / Task Assist chuyển sang `Demo Fallback` liên tục
- **Ý nghĩa:** `GOOGLE_GENERATIVE_AI_API_KEY` chưa cấu hình trên Vercel hoặc đã chạm giới hạn quota miễn phí (`429 RESOURCE_EXHAUSTED`).
- **Kiểm tra đầu tiên:** Lọc log JSON theo `event: "ai_fallback_triggered"` và kiểm tra `reason` (`missing_api_key` hay `quota_or_key_error`).
- **Hành động:** Hệ thống đã tự giữ trải nghiệm không bị lỗi 500 nhờ fallback; cập nhật hoặc xoay vòng `GOOGLE_GENERATIVE_AI_API_KEY` trên Vercel Environment Variables rồi redeploy.

## 3. Runbook: Tối ưu độ trễ Database Production (`p95 < 1.500ms`)
- **Kiểm tra đồng bộ Region (Vercel ↔ PostgreSQL):**
  - Mở **Vercel Dashboard → Project Settings → Functions → Function Region** (mặc định thường là `iad1` US East hoặc `sin1` Singapore).
  - Đảm bảo PostgreSQL instance nằm **cùng khu vực địa lý** với Vercel Function Region để loại bỏ 200–400ms độ trễ mạng xuyên lục địa cho mỗi câu query.
- **Bật Connection Pooler trên `DATABASE_URL`:**
  - Khi chạy trên Serverless (Vercel Functions), dùng chuỗi kết nối qua PgBouncer / Transaction Pooler và giới hạn pool mỗi instance:
    `postgresql://USER:PASS@POOLER_HOST:6543/DB?pgbouncer=true&connection_limit=5&pool_timeout=15`
- **Đồng bộ Composite Indexes mới từ Prisma:**
  - Chạy `npx prisma db push` sau mỗi đợt cập nhật `prisma/schema.prisma` để kích hoạt các composite index (`projectId, deletedAt, updatedAt` và `projectId, sprintId, deletedAt`).
- **Đo kiểm chứng lại sau tối ưu:**
  - `k6 run -e BASE_URL=https://lineflow-chi.vercel.app -e ENV_NAME=post-prod-v2 -e PROFILE=load k6/scripts/perf-benchmark.js`

## 4. Runbook: Quy trình Rollback nhanh trên Vercel
1. Xác định deployment ổn định gần nhất trên Vercel Dashboard hoặc qua CLI/MCP (`list_deployments`).
2. Chạy `vercel rollback <previous-deployment-url>` hoặc gọi Vercel MCP `request_rollback`.
3. Xác minh lại `GET https://lineflow-chi.vercel.app/api/health` trả `200 OK` và chạy lại `k6 run -e BASE_URL=https://lineflow-chi.vercel.app -e PROFILE=smoke k6/scripts/perf-benchmark.js`.
