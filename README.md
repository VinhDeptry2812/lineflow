<div align="center">

# LineFlow AI

### Hệ thống Quản lý Dự án Agile / Scrum & Trợ lý AI Copilot

[![Live Demo](https://img.shields.io/badge/Live_Demo-lineflow--chi.vercel.app-4f46e5?style=for-the-badge&logo=vercel&logoColor=white)](https://lineflow-chi.vercel.app)
[![User Guide](https://img.shields.io/badge/Hướng_dẫn_sử_dụng-/guide-0ea5e9?style=for-the-badge&logo=readthedocs&logoColor=white)](https://lineflow-chi.vercel.app/guide)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma + PostgreSQL](https://img.shields.io/badge/Prisma_6-PostgreSQL-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Vitest](https://img.shields.io/badge/Vitest-67_Tests_Passing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

**LineFlow AI** là ứng dụng Full-stack quản lý dự án theo mô hình **Agile / Scrum & Kanban** lấy cảm hứng từ **Linear** và **Jira**, tích hợp **Workflow Engine tùy biến**, **RBAC 5 cấp + Audit Log**, **8 góc nhìn công việc** và **Trợ lý AI Copilot** có thể phân tích dữ liệu dự án và thực thi thao tác thực tế.

[**Trải nghiệm bản Live Demo**](https://lineflow-chi.vercel.app) · [**Trang hướng dẫn `/guide`**](https://lineflow-chi.vercel.app/guide) · [**Tài liệu `USER_GUIDE.md`**](./USER_GUIDE.md) · [**Production Runbook**](./docs/runbooks/production-ops.md)

</div>

---

## Trải nghiệm nhanh (Demo 1-click)

Truy cập trực tiếp **[https://lineflow-chi.vercel.app/login](https://lineflow-chi.vercel.app/login)** và sử dụng nút **Đăng nhập Demo 1 chạm** (hoặc đăng nhập thủ công với Google / GitHub / Email):

| Vai trò (RBAC) | Email đăng nhập | Mật khẩu | Phạm vi trải nghiệm |
|---|---|---|---|
| **Chủ sở hữu (`OWNER`)** | `admin@lineflow.dev` | `Demo@123` | Toàn quyền: cấu hình Workflow, Custom Status/Issue Type, quản trị thành viên, xem Audit Log, chuyển quyền sở hữu |
| **Thành viên (`MEMBER`)** | `member@lineflow.dev` | `Demo@123` | Tạo/sửa Task & Subtask, kéo thả Kanban, ghi nhận Worklog, bình luận `@mention`, dùng AI Copilot |
| **Khách xem (`VIEWER`)** | `viewer@lineflow.dev` | `Demo@123` | Chế độ chỉ đọc, lọc & xem báo cáo, bấm theo dõi (Watch) công việc — mọi thao tác ghi đều bị chặn ở tầng API |

---

## Giao diện thực tế

### 1. Không gian làm việc & Kanban Board (Compact Pro UI)
Giao diện gọn gàng với thanh điều hướng bên trái thu gọn được (`Ctrl+B`), bộ lọc đa chiều, giới hạn WIP theo cột, thanh chuyển đổi 8 góc nhìn và song ngữ **Tiếng Việt / Tiếng Anh**.

![LineFlow AI Kanban Board](./docs/screenshots/kanban-board.png)

### 2. Bảng điều khiển Thống kê & Năng lực nhóm (Analytics & Workload)
Theo dõi sức khỏe dự án theo thời gian thực: **Cycle Time**, **Lead Time**, **Sprint Velocity**, **Sprint Burndown / Burnup**, phân bổ theo trạng thái tùy biến và bảng **Workload & Capacity** cảnh báo quá tải thành viên.

![LineFlow AI Analytics Dashboard](./docs/screenshots/analytics-workload.png)

### 3. Trợ lý AI Copilot tích hợp ngữ cảnh dự án
AI Copilot đọc dữ liệu thực của dự án đang mở để tóm tắt tiến độ, phát hiện công việc quá hạn/khẩn cấp và thực thi hành động tạo/cập nhật công việc qua thẻ xác nhận (**Hỏi xác nhận trước khi ghi** hoặc **Tự động**).

![LineFlow AI Copilot Drawer](./docs/screenshots/ai-copilot.png)

### 4. Trang hướng dẫn sử dụng công khai (`/guide`)
Tài liệu hướng dẫn chi tiết gồm 8 chương từ A–Z (hỗ trợ tìm kiếm không dấu, mục lục cố định, chuyển đổi song ngữ EN/VI và giao diện Sáng/Tối).

![LineFlow AI Public Guide](./docs/screenshots/guide-page.png)

---

## Tính năng cốt lõi

### 1. Đầy đủ 8 góc nhìn công việc (Multi-View Workspace)
- **Kanban Board:** Kéo thả mượt mà với `@dnd-kit` (Optimistic UI), hiển thị tiến độ Subtask, nhãn màu, Story Points, mức ưu tiên và cảnh báo vượt **WIP Limit**.
- **Backlog & Sprints:** Lập kế hoạch chu kỳ Sprint (`PLANNING` → `ACTIVE` → `COMPLETED`), đảm bảo mỗi dự án chỉ có 1 Sprint đang chạy và tự động xử lý chuyển tiếp (carry-over) công việc chưa hoàn thành khi đóng Sprint.
- **Danh sách (List View) & Thao tác hàng loạt:** Chế độ bảng dữ liệu mật độ cao kèm **Bulk Actions** (đổi trạng thái, ưu tiên, người phụ trách, Sprint hoặc xóa mềm nhiều Task cùng lúc).
- **Lịch (Calendar View):** Quan sát lịch hạn chót theo tháng trực quan.
- **Timeline (Gantt):** Theo dõi trục thời gian `startDate → dueDate`, trực quan hóa tiến độ theo Epic/Sprint.
- **Việc của tôi (My Work):** Lọc nhanh các công việc được giao cho bản thân để tập trung xử lý trong ngày.
- **Thống kê & AI (Analytics & Workload):** Biểu đồ **Sprint Velocity**, **Burndown / Burnup**, phân bổ trạng thái tùy biến, **Cycle Time / Lead Time**, **Workload & Capacity Panel** (theo giờ hoặc Story Points) và xuất báo cáo CSV / JSON.
- **Nhật ký hoạt động (Activity Feed):** Dòng thời gian ghi nhận chi tiết mọi thay đổi trên toàn dự án.

### 2. Workflow Engine & Tùy biến Schema theo từng dự án
- **Trạng thái tùy biến (`Custom Statuses`):** Tạo/sửa/sắp xếp cột trạng thái riêng cho từng dự án, gắn với 3 nhóm ngữ nghĩa chuẩn (`UNSTARTED`, `STARTED`, `COMPLETED`) và đồng bộ 100% từ Kanban sang Modal chi tiết, List, Timeline và Analytics (kèm cơ chế fallback an toàn cho dữ liệu cũ).
- **Loại công việc tùy biến (`Custom Issue Types`):** Mở rộng ngoài 4 loại mặc định (`EPIC`, `STORY`, `TASK`, `BUG`), hỗ trợ cấu hình **mẫu mô tả Markdown tự động điền** khi tạo mới.
- **WIP Limits, Workflow Guards & Automation:**
  - Cảnh báo hoặc chặn kéo thẻ khi cột vượt ngưỡng WIP.
  - Chặn chuyển sang trạng thái hoàn thành nếu còn công việc chặn (`IS_BLOCKED_BY`) hoặc Subtask chưa xong.
  - 4 luật tự động hóa cấu hình bật/tắt ngay trong **Cài đặt dự án**.

### 3. Cộng tác nhóm & Quản lý chi tiết công việc
- **Chi tiết công việc chuyên sâu:** Mô tả Markdown kèm thanh định dạng, phân cấp `Epic → Task → Subtask` (mỗi **Subtask có người phụ trách và hạn chót riêng**).
- **Liên kết phụ thuộc (`Task Links`):** 4 loại quan hệ `BLOCKS`, `IS_BLOCKED_BY`, `RELATES_TO`, `DUPLICATES` kèm cảnh báo trực quan khi bị chặn.
- **Watchers & Thông báo thông minh:** Nút theo dõi công việc (Watch/Watching), bình luận hỗ trợ `@mention`, chuông thông báo In-app tự gom nhóm không trùng lặp.
- **Theo dõi thời gian (Worklog & Persistent Timer):** Ghi nhận giờ thực tế so với ước lượng (`estimatedHours`), bộ đếm thời gian chạy ngầm đồng bộ qua `localStorage` kèm **mini pill trên thanh Topbar** để dừng và lưu nhanh từ bất kỳ màn hình nào.
- **Bộ lọc đã lưu (`Saved Views`), Nhập/Xuất CSV & Thùng rác:** Lưu bộ lọc cá nhân/dùng chung như Linear, import hàng loạt từ CSV, xóa mềm (`deletedAt`) và khôi phục trong **Thùng rác**.
- **Tệp đính kèm Cloud:** Upload qua Cloudinary Signed REST API (có kiểm tra MIME, giới hạn dung lượng và fallback cục bộ khi phát triển offline).

### 4. Bộ 4 công cụ Trợ lý AI (Vercel AI SDK v6 + Gemini 2.5 Flash)
- **AI Copilot Drawer:** Hội thoại nhiều lượt có lưu lịch sử theo từng người dùng & dự án (`AiChatMessage`), hỗ trợ gọi công cụ (Tool Calling) tạo/cập nhật công việc kèm chế độ xác nhận an toàn trước khi ghi.
- **AI Chia nhỏ Task (AI Breakdown):** Nhập mô tả tính năng tự nhiên → tự sinh bộ Task + Subtask + Story Points có cấu trúc JSON chuẩn Zod.
- **Báo cáo Tổng hợp AI (AI Summary):** Phân tích nhanh sức khỏe Sprint, điểm nghẽn và rủi ro tiến độ ngay trong màn hình Thống kê.
- **AI Task Assist:** Hỗ trợ viết lại mô tả, bổ sung Acceptance Criteria hoặc gợi ý chia nhỏ ngay bên trong Modal chi tiết Task.
- **Chế độ Demo Fallback:** Tự động phản hồi thông minh khi môi trường chạy thử chưa cấu hình API key.

### 5. Trải nghiệm người dùng & Song ngữ toàn hệ thống
- **Song ngữ 100% Tiếng Việt (`VI`) ⇄ Tiếng Anh (`EN`)** đồng bộ từ Server đến Client.
- **Giao diện Sáng (mặc định) & Tối (Dark Mode)** theo thiết kế Compact Pro với font `Inter` + `JetBrains Mono`.
- **Command Palette (`Ctrl+K`)**, phím tắt thu gọn Sidebar (`Ctrl+B`) và hiệu ứng chuyển động mượt mà bằng **GSAP** (tôn trọng `prefers-reduced-motion`).

---

## Kiến trúc hệ thống

```mermaid
flowchart TB
    subgraph Client["Tầng Giao diện (Next.js App Router + React 19)"]
        UI["Workspace Shell (8 Views + Command Palette)"]
        DND["Kanban @dnd-kit + Optimistic UI"]
        Charts["Analytics & Workload (Recharts - Dynamic Import)"]
        CopilotUI["AI Copilot Drawer + Worklog Timer (localStorage)"]
        I18n["I18n Provider (VI / EN) + Theme"]
    end

    subgraph Server["Tầng Ứng dụng & API (42 Route Handlers)"]
        Auth["Auth.js v5 (Credentials + Google/GitHub OAuth)"]
        Guard["RBAC 5 cấp + IDOR Check + Zod + Rate Limiter"]
        Workflow["Workflow Engine (Custom Schema, WIP, Guards, Automation)"]
        AIService["Vercel AI SDK v6 (Copilot, Breakdown, Summary, Assist)"]
        Obs["Structured JSON Logger + /api/health"]
    end

    subgraph Infra["Tầng Dữ liệu & Dịch vụ Ngoài"]
        DB[("PostgreSQL (Render) - 20 Prisma Models")]
        Gemini["Google Gemini 2.5 Flash API"]
        Cloud["Cloudinary Signed Upload API"]
    end

    UI --> Auth
    DND --> Guard
    Charts --> Guard
    CopilotUI --> AIService
    Auth --> DB
    Guard --> Workflow
    Workflow --> DB
    AIService --> Gemini
    AIService --> DB
    Guard --> Cloud
    Server --> Obs
```

---

## Điểm nhấn kỹ thuật (Engineering Highlights)

Đây là các bài toán kỹ thuật thực tế đã được giải quyết và kiểm chứng trong dự án:

1. **Sinh mã công việc nguyên tử (Chống Race Condition):**
   - Mỗi dự án duy trì bộ đếm `taskSequence` tăng tuần tự bên trong `prisma.$transaction` kết hợp ràng buộc `@@unique([projectId, code])`, đảm bảo mã `LF-1`, `LF-2`,... không bao giờ trùng lặp ngay cả khi nhiều người tạo task đồng thời.
2. **RBAC Pro 5 cấp, Chống IDOR & Audit Trail:**
   - Ma trận phân quyền tập trung tại [`src/lib/permissions.ts`](./src/lib/permissions.ts) cho 5 vai trò `OWNER > ADMIN > MANAGER > MEMBER > VIEWER`, hỗ trợ chuyển quyền sở hữu Workspace (`transfer-ownership`).
   - Mọi API đều xác thực quyền truy cập theo quan hệ `User ↔ WorkspaceMember ↔ Project ↔ Task` để ngăn lỗi IDOR; các thay đổi nhạy cảm về nhân sự/quy trình được lưu vết vào `WorkspaceAuditLog`.
3. **Xác thực đa phương thức & Bảo mật phiên:**
   - Hỗ trợ đăng nhập Email/Mật khẩu (`bcryptjs`), OAuth **Google & GitHub**, luồng Quên/Đặt lại mật khẩu sử dụng mã ngẫu nhiên băm **SHA-256** dùng một lần có hạn hết hiệu lực (`PasswordResetToken`), cùng Rate Limiting cho các route nhạy cảm ([`src/lib/rate-limit.ts`](./src/lib/rate-limit.ts)).
4. **Kiến trúc dữ liệu linh hoạt với 20 mô hình Prisma:**
   - Thiết kế đầy đủ quan hệ thực tế trong [`prisma/schema.prisma`](./prisma/schema.prisma): `User`, `Account`, `PasswordResetToken`, `Workspace`, `WorkspaceMember`, `WorkspaceInvitation`, `WorkspaceAuditLog`, `Project`, `Sprint`, `Task`, `Subtask`, `TaskLink`, `TaskWatcher`, `Worklog`, `Comment`, `Attachment`, `Notification`, `ActivityLog`, `SavedView`, `AiChatMessage`.
5. **Kiểm thử tự động, Đo tải & Khả năng quan sát (Observability):**
   - **Unit Testing:** **16 file test / 67 test cases PASS** với Vitest (`permissions`, `workflow`, `project-schema`, `workload`, `burndown`, `calendar`, `csv`, `validators`, `security`, `rate-limit`, `reset-token`, `i18n`, `ai`, `cloudinary`, `notifications`, `password-strength`).
   - **Load Testing (k6):** Kịch bản đo hiệu năng trước/sau triển khai tại [`k6/scripts/perf-benchmark.js`](./k6/scripts/perf-benchmark.js).
   - **Production Ops:** Endpoint kiểm tra sức khỏe [`/api/health`](https://lineflow-chi.vercel.app/api/health), structured JSON logging ([`src/lib/logger.ts`](./src/lib/logger.ts)), GitHub Actions CI ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) và sổ tay vận hành ([`docs/runbooks/production-ops.md`](./docs/runbooks/production-ops.md)).

---

## Công nghệ sử dụng (Tech Stack)

| Tầng | Công nghệ & Phiên bản |
|---|---|
| **Framework & UI** | Next.js `16.5.3` (App Router, Turbopack), React `19.3`, TypeScript `5`, Tailwind CSS `4.3` |
| **Tương tác & Biểu đồ** | `@dnd-kit`, `recharts` (tách bundle bằng `next/dynamic`), `cmdk`, `gsap` + `@gsap/react`, `lucide-react` |
| **Backend & Validation** | Next.js Route Handlers (42 endpoints), Zod `4.6`, Prisma ORM `6.19`, PostgreSQL |
| **Xác thực & Bảo mật** | Auth.js v5 (`next-auth@beta`, JWT + Credentials + Google/GitHub OAuth), `bcryptjs` |
| **Trợ lý AI** | Vercel AI SDK `6` (`ai`, `@ai-sdk/google`, `@ai-sdk/react`) — Google Gemini 2.5 Flash |
| **Lưu trữ & Hạ tầng** | Vercel (Hosting), Render PostgreSQL (Database), Cloudinary (File Storage) |
| **Kiểm thử & CI** | Vitest `4.1`, ESLint `10`, Grafana k6, GitHub Actions CI |

---

## Cấu trúc thư mục chính

```text
├── prisma/
│   ├── schema.prisma          # 20 models CSDL PostgreSQL
│   └── seed.ts                # Dữ liệu mẫu (3 tài khoản demo, 2 dự án, Sprint, Tasks)
├── src/
│   ├── app/
│   │   ├── (auth)/            # Login, Register, Forgot & Reset Password
│   │   ├── api/               # 42 API Route Handlers (Auth, Tasks, Sprints, AI, Workspaces...)
│   │   ├── guide/             # Trang hướng dẫn sử dụng công khai (/guide)
│   │   └── invite/[token]/    # Trang tiếp nhận lời mời vào Workspace
│   ├── components/
│   │   ├── ai/                # AI Copilot Drawer, AI Task Generator Modal
│   │   ├── analytics/         # Analytics Dashboard, Workload Panel, Activity Feed
│   │   ├── board/             # Kanban, List, Backlog & Sprints, Timeline, Calendar
│   │   ├── task/              # Task Detail Modal, Subtasks, Worklog, Links, Comments, Attachments
│   │   └── workspace/         # Shell, Sidebar, Filter Bar, Project Settings, Members, Trash, Profile
│   └── lib/                   # Permissions, Workflow, Project Schema, Workload, AI, i18n, Tests
├── docs/
│   ├── runbooks/              # Sổ tay vận hành Production
│   └── screenshots/           # Ảnh chụp giao diện thực tế
├── k6/scripts/                # Kịch bản benchmark hiệu năng k6
└── USER_GUIDE.md              # Tài liệu hướng dẫn sử dụng chi tiết
```

---

## Hướng dẫn cài đặt và chạy cục bộ (Local Development)

### Yêu cầu môi trường
- Node.js `>= 20` và `npm`
- PostgreSQL `>= 15` (cài trực tiếp, qua Docker `docker-compose.yml` hoặc dùng PostgreSQL Cloud như Render/Neon/Supabase)

### Bước 1: Clone dự án & cài đặt dependencies
```bash
git clone https://github.com/VinhDeptry2812/lineflow.git
cd lineflow
npm install
```

### Bước 2: Cấu hình biến môi trường
Sao chép file mẫu và điền thông tin phù hợp:
```bash
cp .env.example .env
```

Các biến môi trường chính trong `.env`:

| Biến môi trường | Bắt buộc | Mô tả |
|---|---|---|
| `DATABASE_URL` | Có | Chuỗi kết nối PostgreSQL |
| `AUTH_SECRET` | Có | Chuỗi bí mật ký JWT của Auth.js (`openssl rand -base64 32`) |
| `AUTH_TRUST_HOST` | Khuyến nghị | Đặt `"true"` khi chạy sau reverse proxy / Vercel |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Tùy chọn | API Key Gemini (bỏ trống sẽ dùng chế độ Demo Fallback) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Tùy chọn | Bật nút đăng nhập bằng Google OAuth |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | Tùy chọn | Bật nút đăng nhập bằng GitHub OAuth |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Tùy chọn | Lưu tệp đính kèm trên Cloudinary (bỏ trống sẽ lưu cục bộ tại `public/uploads/`) |

### Bước 3: Khởi tạo PostgreSQL, đẩy Schema & Seed dữ liệu mẫu
```bash
# Khởi chạy PostgreSQL bằng Docker (tùy chọn nếu dùng DB cục bộ)
docker compose up -d

# Đồng bộ cấu trúc 20 bảng Prisma vào PostgreSQL
npx prisma db push

# Tạo sẵn dữ liệu mẫu (3 tài khoản demo, Workspace, 2 Dự án, Sprint & Tasks)
npx tsx prisma/seed.ts
```

### Bước 4: Khởi chạy & kiểm tra chất lượng mã nguồn
```bash
# Chạy máy chủ phát triển tại http://localhost:3000
npm run dev

# Kiểm tra TypeScript, ESLint, Unit Tests và Production Build
npx tsc --noEmit
npm run lint
npm run test
npm run build
```

---

## Hướng dẫn triển khai Production (Vercel + Render PostgreSQL + Cloudinary)

1. **Cơ sở dữ liệu (Render PostgreSQL):** Tạo instance PostgreSQL trên [Render](https://render.com/), lấy External Connection String gán vào biến `DATABASE_URL`.
2. **Lưu trữ tệp (Cloudinary — tùy chọn):** Cấu hình `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` để lưu tệp đính kèm an toàn trên Cloud thay vì ổ đĩa tạm của Serverless Function.
3. **Đăng nhập Social (tùy chọn):** Tạo ứng dụng OAuth trên Google Cloud Console và GitHub Developer Settings với Callback URL:
   - `https://<ten-mien-cua-ban>/api/auth/callback/google`
   - `https://<ten-mien-cua-ban>/api/auth/callback/github`
4. **Deploy trên Vercel:** Kết nối repository GitHub với [Vercel](https://vercel.com/), nạp toàn bộ biến môi trường và triển khai.
5. **Đồng bộ CSDL Production & Kiểm tra sức khỏe:** Chạy `npx prisma db push` trỏ tới `DATABASE_URL` production và kiểm tra endpoint `GET /api/health` trả về `200 OK`.
