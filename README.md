<div align="center">

# Lineflow

### Nền tảng Quản lý Dự án Agile / Scrum chuẩn Linear & Trợ lý AI Copilot

[![Live Demo](https://img.shields.io/badge/Live_Demo-lineflow--chi.vercel.app-4f46e5?style=for-the-badge&logo=vercel&logoColor=white)](https://lineflow-chi.vercel.app)
[![User Guide](https://img.shields.io/badge/Hướng_dẫn_sử_dụng-/guide-0ea5e9?style=for-the-badge&logo=readthedocs&logoColor=white)](https://lineflow-chi.vercel.app/guide)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma + PostgreSQL](https://img.shields.io/badge/Prisma_6-PostgreSQL-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Vitest](https://img.shields.io/badge/Vitest-89_Tests_Passing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright E2E](https://img.shields.io/badge/Playwright-5_E2E_Passing-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)

**Lineflow** là ứng dụng Full-stack quản lý dự án theo mô hình **Agile / Scrum & Kanban** mang thiết kế tối giản độ chính xác cao lấy cảm hứng từ **Linear** và **Jira**, tích hợp **Workflow Engine tùy biến**, **RBAC 5 cấp + Audit Log**, **8 góc nhìn công việc**, **Task Detail Full View (`Shift+F`) đồng bộ URL**, **Tích hợp Discord & Telegram** và **Trợ lý AI Copilot** có thể phân tích dữ liệu dự án và thực thi thao tác thực tế.

[**Trải nghiệm bản Live Demo**](https://lineflow-chi.vercel.app) · [**Trang hướng dẫn `/guide`**](https://lineflow-chi.vercel.app/guide) · [**Tài liệu `USER_GUIDE.md`**](./USER_GUIDE.md) · [**Production Runbook**](./docs/runbooks/production-ops.md)

</div>

---

## Trải nghiệm nhanh (Demo 1-click)

Truy cập trực tiếp **[https://lineflow-chi.vercel.app/login](https://lineflow-chi.vercel.app/login)** và sử dụng nút **Đăng nhập Demo 1 chạm** (hoặc đăng nhập với Google / GitHub / Email):

| Vai trò (RBAC) | Email đăng nhập | Mật khẩu | Phạm vi trải nghiệm |
|---|---|---|---|
| **Chủ sở hữu (`OWNER`)** | `admin@lineflow.dev` | `Demo@123` | Toàn quyền: cấu hình Workflow, Custom Status/Issue Type, tích hợp Discord/Telegram, quản trị thành viên, xem Audit Log, chuyển quyền sở hữu |
| **Thành viên (`MEMBER`)** | `member@lineflow.dev` | `Demo@123` | Tạo/sửa Task & Subtask, kéo thả Kanban, ghi nhận Worklog, bình luận `@mention`, dùng AI Copilot |
| **Khách xem (`VIEWER`)** | `viewer@lineflow.dev` | `Demo@123` | Chế độ chỉ đọc, lọc & xem báo cáo, bấm theo dõi (Watch) công việc — mọi thao tác ghi đều bị chặn ở tầng API |

---

## Giao diện thực tế

### 1. Không gian làm việc & Kanban Board (Linear Precision UI + Logo Lineflow)
Thiết kế **Precision Neutral + Single Indigo Accent** với logo **Kinetic Flow Ribbon**, Sidebar trái thu gọn được (`Ctrl+B`) có thanh chỉ báo trượt GSAP 60fps, bộ lọc đa chiều, giới hạn WIP theo cột, đồng bộ thông minh theo chu kỳ và song ngữ **Tiếng Việt / Tiếng Anh**.

![Lineflow Kanban Board](./docs/screenshots/kanban-board.png)

### 2. Chi tiết công việc Full View (GSAP Flip `Shift+F`) & Đồng bộ URL (`?task=LF-1`)
Bấm thẻ công việc mở nhanh **Center Modal** giữ nguyên vị trí cuộn của Kanban (`Esc` đóng ngay); bấm nút **Expand** hoặc nhấn `Shift+F` bung mượt bằng **GSAP Flip** thành **Full View** phủ kín vùng bên phải Sidebar với **2 cột cuộn độc lập**, kèm nút **Copy Link** và Deep-Link mở thẳng Full View cho đồng đội.

![Lineflow Task Detail Full View](./docs/screenshots/task-fullview.png)

### 3. Modal Cài đặt Dự án & Hồ sơ Cá nhân bố cục 2 cột (Linear / Notion Style)
Cả hai cửa sổ cấu hình đều áp dụng bố cục 2 cột thoáng rộng với Sidebar điều hướng dọc có chỉ báo trượt GSAP, **Setting Cards** phân nhóm khoa học, nút gạt **Toggle Switch** chuẩn accessibility, tích hợp **Discord / Telegram** và khu vực **Danger Zone** tách riêng.

![Lineflow Project Settings 2-Column Modal](./docs/screenshots/project-settings.png)

![Lineflow Personal Profile 2-Column Modal](./docs/screenshots/profile-modal.png)

### 4. Thống kê Sức khỏe Dự án & Năng lực nhóm (Analytics & Workload)
Theo dõi **Cycle Time**, **Lead Time**, **Sprint Velocity**, **Sprint Burndown / Burnup**, phân bổ theo trạng thái tùy biến và bảng **Workload & Capacity** cảnh báo quá tải thành viên.

![Lineflow Analytics Dashboard](./docs/screenshots/analytics-workload.png)

### 5. Màn hình Đăng nhập Split-Screen sống động (GSAP Live Kanban Preview)
Nhận diện thương hiệu **Lineflow** sắc nét kèm bảng mô phỏng Kanban sống động bằng GSAP, hỗ trợ OAuth (Google / GitHub) và đăng nhập Demo RBAC 1 chạm.

![Lineflow Login Page](./docs/screenshots/login-brand.png)

---

## Tính năng cốt lõi

### 1. Đầy đủ 8 góc nhìn công việc (Multi-View Workspace)
- **Kanban Board:** Kéo thả mượt mà với `@dnd-kit` (Optimistic UI), hiển thị tiến độ Subtask, nhãn màu, Story Points, mức ưu tiên và cảnh báo vượt **WIP Limit**.
- **Backlog & Sprints:** Lập kế hoạch chu kỳ Sprint (`PLANNING` → `ACTIVE` → `COMPLETED`), đảm bảo mỗi dự án chỉ có 1 Sprint đang chạy và tự động xử lý chuyển tiếp (carry-over) công việc chưa hoàn thành khi đóng Sprint.
- **Danh sách (List View) & Thao tác hàng loạt:** Chế độ bảng dữ liệu mật độ cao kèm **Bulk Actions** (đổi trạng thái, ưu tiên, người phụ trách, Sprint hoặc xóa mềm chuẩn RBAC nhiều Task cùng lúc).
- **Lịch (Calendar View):** Quan sát và dời lịch hạn chót trực quan theo tháng.
- **Timeline (Gantt):** Theo dõi trục thời gian `startDate → dueDate`, trực quan hóa tiến độ theo Epic/Sprint.
- **Việc của tôi (My Work):** Lọc nhanh các công việc được giao cho bản thân để tập trung xử lý trong ngày.
- **Thống kê & AI (Analytics & Workload):** Biểu đồ **Sprint Velocity**, **Burndown / Burnup**, phân bổ trạng thái tùy biến, **Cycle Time / Lead Time**, **Workload & Capacity Panel** (theo giờ hoặc Story Points) và xuất báo cáo CSV / JSON.
- **Nhật ký hoạt động (Activity Feed):** Dòng thời gian ghi nhận chi tiết mọi thay đổi trên toàn dự án.

### 2. Workflow Engine & Tùy biến Schema theo từng dự án
- **Trạng thái tùy biến (`Custom Statuses`):** Tạo/sửa/sắp xếp cột trạng thái riêng cho từng dự án kèm 3 bộ mẫu cài sẵn (Presets), gắn với nhóm ngữ nghĩa (`BACKLOG`, `UNSTARTED`, `STARTED`, `COMPLETED`) và đồng bộ 100% từ Kanban sang Modal chi tiết, List, Timeline, Analytics và AI Copilot.
- **Loại công việc tùy biến (`Custom Issue Types`):** Mở rộng ngoài 4 loại mặc định (`EPIC`, `STORY`, `TASK`, `BUG`), hỗ trợ cấu hình **mẫu mô tả Markdown tự động điền** khi tạo mới.
- **WIP Limits, Workflow Guards & Automation:**
  - Cảnh báo vượt ngưỡng WIP trên cột Kanban.
  - Chặn chuyển sang trạng thái hoàn thành nếu còn công việc chặn (`IS_BLOCKED_BY`) hoặc Subtask chưa xong — áp dụng đồng bộ trên cả Modal, kéo thả Kanban (`PATCH /api/tasks/reorder`), Bulk Actions và AI Copilot.
  - Tự động hoàn thành công việc cha khi xong 100% Subtasks, tự chuyển sang Đang làm khi gán người phụ trách, và tự gửi thông báo khi gỡ chặn.

### 3. Cộng tác nhóm, Task Detail Pro & Đồng bộ thời gian thực
- **Center Modal ↔ Full View (GSAP Flip `Shift+F`):** Duyệt nhanh nhiều task trên Kanban không mất vị trí cuộn, hoặc mở toàn màn hình với 2 cột cuộn độc lập để viết spec dài.
- **Đồng bộ URL nhẹ & Deep-Link (`?task=LF-12`):** Mở task tự gắn `?task=<code>` không reload trang; nút **Copy Link** chia sẻ trực tiếp tới đồng đội (mở link sẽ tự bật thẳng **Full View**, hỗ trợ tra cứu theo cả `id` và mã `code` ngay cả khi task nằm ở trang phân trang phía sau).
- **Smart Incremental Sync & Server-side Pagination:** Đồng bộ bảng nhẹ nhàng qua `GET /api/tasks/sync` (chỉ nạp lại khi `updatedAt` thay đổi, tự tạm dừng khi tab ẩn hoặc đang kéo thả Kanban) cùng phân trang `cursor` phía máy chủ cho dự án lớn.
- **Chi tiết công việc chuyên sâu:** Mô tả Markdown kèm thanh định dạng, phân cấp `Epic → Task → Subtask` (mỗi **Subtask có người phụ trách và hạn chót riêng**), liên kết phụ thuộc (`BLOCKS`, `IS_BLOCKED_BY`, `RELATES_TO`, `DUPLICATES`), Watchers, bình luận `@mention`, tệp đính kèm Cloudinary và bộ đếm giờ **Worklog Persistent Timer** chạy ngầm hiển thị mini pill trên Topbar.
- **Tích hợp Outgoing Webhooks (Discord & Telegram):** Đẩy sự kiện tạo công việc, đổi trạng thái và hoàn thành Sprint trực tiếp sang nhóm Discord / Telegram (chống SSRF bằng whitelist domain nghiêm ngặt, che bí mật đầu ra, hỗ trợ nút **Gửi tin nhắn thử**).

### 4. Bộ 4 công cụ Trợ lý AI (Vercel AI SDK v6 + Gemini 2.5 Flash)
- **AI Copilot Drawer:** Hội thoại nhiều lượt có lưu lịch sử theo từng người dùng & dự án (`AiChatMessage`), mở/đóng 2 chiều bằng GSAP, hỗ trợ gọi công cụ (Tool Calling) tạo/cập nhật/phân công công việc tuân thủ Custom Statuses & Workflow Guards kèm chế độ xác nhận an toàn trước khi ghi.
- **AI Chia nhỏ Task (AI Breakdown):** Nhập mô tả tính năng tự nhiên → tự sinh bộ Task + Subtask + Story Points có cấu trúc JSON chuẩn Zod.
- **Báo cáo Tổng hợp AI (AI Summary):** Phân tích nhanh sức khỏe Sprint, điểm nghẽn và rủi ro tiến độ ngay trong màn hình Thống kê.
- **AI Task Assist:** Hỗ trợ viết lại mô tả, bổ sung Acceptance Criteria hoặc gợi ý chia nhỏ ngay bên trong màn hình chi tiết Task.
- **Chế độ Demo Fallback:** Tự động phản hồi thông minh khi môi trường chạy thử chưa cấu hình API key.

### 5. Hệ thống thiết kế, Chuyển động & Song ngữ
- **Nhận diện thương hiệu Lineflow:** Logo vector thủ công **Kinetic Flow Ribbon** (`<LineflowLogo />`) đồng bộ với favicon SVG (`src/app/icon.svg`).
- **Thang chữ 6 cấp độ nhất quán:** Font `Inter` + `JetBrains Mono` (`tabular-nums`) với các cấp kích thước đồng bộ trên toàn bộ giao diện.
- **Song ngữ 100% Tiếng Việt (`VI`) ⇄ Tiếng Anh (`EN`)** & **Chế độ Sáng (mặc định) / Tối (Dark Mode)**.
- **Hiệu ứng GSAP 60fps Snappy Pro:** Tối ưu chỉ dùng thuộc tính GPU (`transform`, `opacity`), hỗ trợ `GSAP Flip`, hoạt ảnh mở/đóng 2 chiều cho Modal/Drawer và tự động tôn trọng `prefers-reduced-motion`.

---

## Kiến trúc hệ thống

```mermaid
flowchart TB
    subgraph Client["Tầng Giao diện (Next.js 16 App Router + React 19)"]
        UI["Workspace Shell (8 Views + Command Palette + URL Sync)"]
        DND["Kanban @dnd-kit + Optimistic UI + Smart Sync"]
        Detail["Task Detail (Center Modal ↔ GSAP Flip Full View)"]
        Modals["2-Column Modals (Project Settings & Profile) + AI Copilot"]
        I18n["I18n Provider (VI / EN) + Light/Dark Theme"]
    end

    subgraph Server["Tầng Ứng dụng & API (41 Route Handlers)"]
        Auth["Auth.js v5 (Credentials + Google/GitHub OAuth)"]
        Guard["RBAC 5 cấp + IDOR Check + Zod + Rate Limiter + CSP"]
        Service["Task Mutation Service + Workflow Engine + Custom Schema"]
        AIService["Vercel AI SDK v6 (Copilot Tools, Breakdown, Summary, Assist)"]
        Webhook["Outgoing Integrations (Discord / Telegram Anti-SSRF)"]
        Obs["Structured JSON Logger + /api/health"]
    end

    subgraph Infra["Tầng Dữ liệu & Dịch vụ Ngoài"]
        DB[("PostgreSQL (Prisma 6) - 20 Models + Composite Indexes")]
        Gemini["Google Gemini 2.5 Flash API"]
        Cloud["Cloudinary Signed Upload + Resend Email API"]
    end

    UI --> Auth
    DND --> Guard
    Detail --> Guard
    Modals --> AIService
    Auth --> DB
    Guard --> Service
    Service --> DB
    Service --> Webhook
    AIService --> Gemini
    AIService --> DB
    Guard --> Cloud
    Server --> Obs
```

---

## Điểm nhấn kỹ thuật (Engineering Highlights)

1. **Sinh mã công việc nguyên tử (Chống Race Condition):**
   - Mỗi dự án duy trì bộ đếm `taskSequence` tăng nguyên tử bên trong `prisma.$transaction` kết hợp ràng buộc `@@unique([projectId, code])`, đảm bảo mã `LF-1`, `LF-2`,... không bao giờ trùng lặp kể cả khi tạo đồng thời.
2. **RBAC Pro 5 cấp, Chống IDOR & Xóa mềm nhất quán:**
   - Ma trận phân quyền tập trung tại [`src/lib/permissions.ts`](./src/lib/permissions.ts) cho 5 vai trò `OWNER > ADMIN > MANAGER > MEMBER > VIEWER`, hỗ trợ chuyển quyền sở hữu Workspace (`transfer-ownership`) và lưu vết `WorkspaceAuditLog`.
   - Kiểm tra IDOR chặt chẽ ở mọi tầng API (bao gồm `Subtask`, tạo công việc cross-tenant, tra cứu mã `LF-12` deep-link và Bulk Actions xóa mềm kèm Workflow Guards).
3. **Đồng bộ Workflow Guards trên toàn hệ thống:**
   - Trích xuất nghiệp vụ chung vào [`src/lib/services/task-mutation.service.ts`](./src/lib/services/task-mutation.service.ts), dùng thống nhất cho cập nhật trực tiếp, kéo thả Kanban (`reorder`), thao tác hàng loạt (`bulk`) và AI Copilot (`copilot/execute`).
4. **Bảo mật Production (CSP, Auth & Anti-SSRF):**
   - Siết Content-Security-Policy cho môi trường Production tại [`src/lib/security.ts`](./src/lib/security.ts) (loại bỏ `'unsafe-eval'`, chỉ bật `upgrade-insecure-requests` trên HTTPS).
   - Quên/Đặt lại mật khẩu dùng token ngẫu nhiên băm **SHA-256** một lần có hạn hết hiệu lực; tích hợp Discord/Telegram dùng whitelist domain nghiêm ngặt chống SSRF và luôn che bí mật trước khi gửi xuống trình duyệt.
5. **Kiểm thử đa tầng (Unit + API Integration + E2E + Load Test):**
   - **Vitest (23 tệp / 89 tests PASS):** Bao phủ toàn bộ logic nghiệp vụ lẫn API integration tests cho IDOR, Soft-delete Bulk, Reorder Guards, Copilot Custom Status, Deep-link tra cứu mã task và Integrations Anti-SSRF.
   - **Playwright E2E (5 luồng PASS):** Kiểm chứng trực tiếp trên trình duyệt thực tế luồng Đăng nhập, Logo Lineflow, 2 Modal 2 cột, Task Detail Center Modal ↔ GSAP Flip Full View + Deep-link `?task=`, AI Copilot 2 chiều và trang `/guide`.
   - **Load Testing (k6) & Production Ops:** Kịch bản benchmark tại [`k6/scripts/perf-benchmark.js`](./k6/scripts/perf-benchmark.js), endpoint `/api/health`, GitHub Actions CI ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) và sổ tay vận hành ([`docs/runbooks/production-ops.md`](./docs/runbooks/production-ops.md)).

---

## Công nghệ sử dụng (Tech Stack)

| Tầng | Công nghệ & Phiên bản |
|---|---|
| **Framework & UI** | Next.js `16.5.3` (App Router, Turbopack), React `19.3`, TypeScript `5`, Tailwind CSS `4.3` |
| **Tương tác & Chuyển động** | `@dnd-kit`, `gsap` + `gsap/Flip` + `@gsap/react`, `recharts` (`next/dynamic`), `cmdk`, `lucide-react` |
| **Backend & Dữ liệu** | Next.js Route Handlers (41 endpoints), Zod `4.6`, Prisma ORM `6.19`, PostgreSQL |
| **Xác thực & Bảo mật** | Auth.js v5 (`next-auth@beta`, JWT + Credentials + Google/GitHub OAuth), `bcryptjs`, CSP Hardening |
| **Trợ lý AI & Tích hợp** | Vercel AI SDK `6` (Gemini 2.5 Flash), Discord Webhook, Telegram Bot API, Resend Email, Cloudinary |
| **Kiểm thử & CI** | Vitest `4.1` (89 tests), Playwright `1.66` (5 E2E), ESLint `10`, Grafana k6, GitHub Actions CI |

---

## Cấu trúc thư mục chính

```text
├── prisma/
│   ├── schema.prisma          # 20 models CSDL PostgreSQL kèm composite indexes
│   └── seed.ts                # Dữ liệu mẫu (3 tài khoản demo, 2 dự án, Sprint, Tasks)
├── src/
│   ├── app/
│   │   ├── (auth)/            # Login, Register, Forgot & Reset Password
│   │   ├── api/               # 41 API Route Handlers + API Integration Tests (__tests__)
│   │   ├── guide/             # Trang hướng dẫn sử dụng công khai (/guide)
│   │   ├── invite/[token]/    # Trang tiếp nhận lời mời vào Workspace
│   │   └── icon.svg           # Favicon SVG thương hiệu Lineflow
│   ├── components/
│   │   ├── ai/                # AI Copilot Drawer, AI Task Generator Modal
│   │   ├── analytics/         # Analytics Dashboard, Workload Panel, Activity Feed
│   │   ├── board/             # Kanban, List, Backlog & Sprints, Timeline, Calendar
│   │   ├── task/              # Task Detail (Modal ↔ Full View), Sidebar, Subtasks, Worklog, Links
│   │   ├── ui/                # LineflowLogo, ToggleSwitch, CustomSelect, Toast, Markdown
│   │   └── workspace/         # Shell, Sidebar, Filter Bar, 2-Col Settings & Profile Modals, Members, Trash
│   ├── hooks/                 # use-workspace-filters, use-task-mutations, use-board-sync, use-worklog-timer-bar
│   └── lib/                   # Services, Permissions, Workflow, Integrations, Motion, Security, AI, i18n
├── e2e/
│   └── smoke.spec.ts          # Bộ kiểm thử E2E Playwright 5 luồng cốt lõi
├── docs/
│   ├── runbooks/              # Sổ tay vận hành Production
│   └── screenshots/           # Ảnh chụp giao diện thực tế Lineflow
├── k6/scripts/                # Kịch bản benchmark hiệu năng k6
└── USER_GUIDE.md              # Tài liệu hướng dẫn sử dụng chi tiết
```

---

## Hướng dẫn cài đặt và chạy cục bộ (Local Development)

### Yêu cầu môi trường
- Node.js `>= 20` và `npm`
- PostgreSQL `>= 15` (cài trực tiếp, qua `docker-compose.yml` hoặc dùng PostgreSQL Cloud như Render / Neon / Supabase)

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
| `DATABASE_URL` | Có | Chuỗi kết nối PostgreSQL (Production nên dùng Connection Pooler cùng region với Vercel) |
| `AUTH_SECRET` | Có | Chuỗi bí mật ký JWT của Auth.js (`openssl rand -base64 32`) |
| `AUTH_TRUST_HOST` | Khuyến nghị | Đặt `"true"` khi chạy sau reverse proxy / Vercel |
| `NEXT_PUBLIC_APP_URL` | Khuyến nghị | URL gốc ứng dụng để sinh link trong email mời & đặt lại mật khẩu |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Tùy chọn | API Key Gemini (bỏ trống sẽ dùng chế độ Demo Fallback) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Tùy chọn | Bật nút đăng nhập bằng Google OAuth |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | Tùy chọn | Bật nút đăng nhập bằng GitHub OAuth |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Tùy chọn | Lưu tệp đính kèm & ảnh đại diện trên Cloudinary (bỏ trống sẽ lưu cục bộ tại `public/uploads/`) |
| `RESEND_API_KEY` / `EMAIL_FROM` | Tùy chọn | Gửi email giao dịch mời thành viên & đặt lại mật khẩu qua Resend |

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

# Kiểm tra TypeScript, ESLint, Unit/API Tests và Production Build
npx tsc --noEmit
npm run lint
npm run test
npm run build

# Chạy kiểm thử E2E trên trình duyệt Chromium
npx playwright test
```

---

## Hướng dẫn triển khai Production (Vercel + PostgreSQL + Cloudinary)

1. **Cơ sở dữ liệu (Render / Neon / Supabase PostgreSQL):** Tạo database cùng region với Vercel, lấy Connection String (khuyến nghị Connection Pooler) gán vào biến `DATABASE_URL`.
2. **Lưu trữ tệp & Email (tùy chọn):** Cấu hình `CLOUDINARY_*` cho tệp đính kèm/avatar và `RESEND_API_KEY` + `EMAIL_FROM` cho email giao dịch.
3. **Đăng nhập Social (tùy chọn):** Tạo ứng dụng OAuth trên Google Cloud Console và GitHub Developer Settings với Callback URL:
   - `https://<ten-mien-cua-ban>/api/auth/callback/google`
   - `https://<ten-mien-cua-ban>/api/auth/callback/github`
4. **Deploy trên Vercel:** Kết nối repository GitHub với [Vercel](https://vercel.com/), nạp toàn bộ biến môi trường và triển khai.
5. **Đồng bộ CSDL Production & Kiểm tra sức khỏe:** Chạy `npx prisma db push` trỏ tới `DATABASE_URL` production và kiểm tra endpoint `GET /api/health` trả về `200 OK`.
