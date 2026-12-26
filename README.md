# LineFlow AI — Hệ thống Quản lý Dự án Agile & AI (Mini Linear / Jira SaaS)

Ứng dụng Fullstack quản lý dự án chuẩn Agile/Scrum lấy cảm hứng từ **Linear** và **Jira**, xây dựng trên **Next.js 16 (App Router + Turbopack)**, **Prisma + PostgreSQL**, **Auth.js v5**, **Vercel AI SDK (Google Gemini 2.5 Flash)** và phong cách thiết kế **Bio-Luminescent** kết hợp **GSAP**.

## Tính năng nổi bật

### 1. Quản lý Agile / Scrum chuẩn Jira
- **Backlog & Sprints:** Tạo Sprint (`PLANNING`), bắt đầu Sprint (`ACTIVE`, đảm bảo mỗi dự án chỉ có 1 Sprint đang chạy), hoàn thành Sprint (`COMPLETED`) với giao dịch tự động chuyển task chưa xong về Backlog hoặc Sprint kế tiếp.
- **Phân cấp Issue & Ước lượng:** Hỗ trợ đầy đủ 4 loại `EPIC`, `STORY`, `TASK`, `BUG`, liên kết `Epic → Task` có thanh tiến độ, và ước lượng **Story Points** theo dãy Fibonacci (`1, 2, 3, 5, 8, 13`).
- **Kanban Board & List View:** Kéo-thả mượt mà với `@dnd-kit` (Optimistic UI), tự động tập trung vào **Active Sprint** (có nút bật/tắt xem tất cả), bộ lọc đa chiều đồng bộ URL query params và xuất CSV.
- **Chống trùng mã Task nguyên tử:** Sinh mã công việc (`LF-1`, `LF-2`, ...) qua `taskSequence` trong `prisma.$transaction` kết hợp `@@unique([projectId, code])`.

### 2. Cộng tác Nhóm, Phụ thuộc & Tệp đính kèm
- **Task Dependencies:** Liên kết phụ thuộc (`BLOCKS`, `IS_BLOCKED_BY`, `RELATES_TO`, `DUPLICATES`) kèm cảnh báo trực quan khi công việc đang bị chặn.
- **In-app Notifications & `@mention`:** Chuông thông báo thời gian thực (Smart Polling tự dừng khi ẩn tab), gợi ý `@mention` thành viên trong bình luận và đánh dấu đã đọc.
- **Workspace Invite Links & RBAC:** Phân quyền 3 cấp `ADMIN`, `MEMBER`, `VIEWER`; Admin có thể tạo đường dẫn mời `/invite/[token]` (hiệu lực 7 ngày), thu hồi link hoặc đổi vai trò thành viên.
- **Tệp đính kèm (Cloudinary + Local Fallback):** Tải lên ảnh/tài liệu trực tiếp qua Cloudinary Signed REST API (tự động fallback lưu cục bộ an toàn với giới hạn 5MB và kiểm tra MIME).

### 3. Trợ lý AI & Thống kê Chuyên sâu
- **AI Breakdown (Gemini 2.5 Flash):** Tự động phân rã mô tả tính năng thành danh sách Task & Subtasks có cấu trúc JSON; tự chuyển sang **Demo Fallback** khi chưa cấu hình API key.
- **Analytics & Scrum Charts:** Biểu đồ **Sprint Velocity**, **Sprint Burndown**, tiến độ công việc và tải công việc thành viên bằng `recharts` (tách bundle bằng `next/dynamic`).
- **Command Palette (`Ctrl+K`), Dark/Light Mode & GSAP Motion:** Tìm kiếm nhanh toàn hệ thống, hỗ trợ `prefers-reduced-motion`, trang `error.tsx` & `not-found.tsx` chuẩn Production.

## Kiến trúc công nghệ
- **Frontend:** Next.js `16.5.3` (App Router, Turbopack), React `19.3`, TypeScript `5`, Tailwind CSS `4`, `@dnd-kit`, `cmdk`, `recharts`, `gsap` + `@gsap/react`, `lucide-react`.
- **Backend & Database:** Next.js Route Handlers, `zod` validation, Prisma ORM `6.19`, PostgreSQL (Docker / Supabase).
- **Auth & AI:** Auth.js v5 (`next-auth@beta`, JWT + Credentials), Vercel AI SDK (`@ai-sdk/google`).
- **Testing & CI:** Vitest (`npm run test`), ESLint 10 (`npm run lint`), GitHub Actions CI (`.github/workflows/ci.yml`).

## Hướng dẫn chạy dự án cục bộ

### 1. Sao chép cấu hình môi trường
```bash
cp .env.example .env
```

### 2. Khởi chạy PostgreSQL (Docker hoặc Supabase)
```bash
docker compose up -d
```

### 3. Đồng bộ Database & Khởi tạo dữ liệu mẫu
```bash
npx prisma db push
npx tsx prisma/seed.ts
```

### 4. Chạy ứng dụng & Kiểm thử chất lượng
```bash
npm run dev
npm run lint
npx tsc --noEmit
npm run test
npm run build
```
Mở `http://localhost:3000` và bấm **Đăng nhập Demo 1-click** (`admin@lineflow.dev` / `member@lineflow.dev` / `viewer@lineflow.dev`, mật khẩu `Demo@123`).

## Hướng dẫn Deploy lên Production (Vercel + Supabase + Cloudinary)
1. **Database (Supabase):** Tạo dự án PostgreSQL trên [Supabase](https://supabase.com/), lấy Connection String gán vào `DATABASE_URL`.
2. **File Storage (Cloudinary — tùy chọn):** Lấy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` từ [Cloudinary](https://cloudinary.com/) để lưu tệp đính kèm trên Cloud.
3. **Deploy trên Vercel:** Kết nối GitHub repository với [Vercel](https://vercel.com/) và cấu hình đầy đủ các biến môi trường trong `.env.example`.
4. **Khởi tạo bảng Production:** Chạy `npx prisma db push` và `npx tsx prisma/seed.ts` trỏ tới `DATABASE_URL` production.
