# Hướng dẫn Sử dụng Chi tiết — LineFlow AI

> **Đường dẫn trực tuyến:** https://lineflow-chi.vercel.app  
> **Trang hướng dẫn tương tác ngay trong ứng dụng:** https://lineflow-chi.vercel.app/guide (mở công khai, hỗ trợ song ngữ EN ⇄ VI & tìm kiếm nhanh)

---

## Mục lục
1. [Bắt đầu nhanh trong 5 phút (Quick Start)](#1-bắt-đầu-nhanh-trong-5-phút-quick-start)
2. [Workspace & Phân quyền 5 cấp (RBAC Pro)](#2-workspace--phân-quyền-5-cấp-rbac-pro)
3. [Tùy biến Quy trình (Custom Statuses, Issue Types & Automation)](#3-tùy-biến-quy-trình-custom-statuses-issue-types--automation)
4. [8 Chế độ xem công việc & Bộ lọc thông minh](#4-8-chế-độ-xem-công-việc--bộ-lọc-thông-minh)
5. [Quản lý Chi tiết Công việc (Task Detail Pro)](#5-quản-lý-chi-tiết-công-việc-task-detail-pro)
6. [Bộ công cụ Trợ lý AI (Copilot, Breakdown & Toolbar)](#6-bộ-công-cụ-trợ-lý-ai-copilot-breakdown--toolbar)
7. [Cá nhân hóa, Ngôn ngữ & Bố cục làm việc](#7-cá-nhân-hóa-ngôn-ngữ--bố-cục-làm-việc)
8. [Bảng Phím tắt & Câu hỏi thường gặp (FAQ)](#8-bảng-phím-tắt--câu-hỏi-thường-gặp-faq)

---

## 1. Bắt đầu nhanh trong 5 phút (Quick Start)

```mermaid
flowchart LR
    A["Đăng nhập (/login)<br/>Email / Google / GitHub"] --> B["Chọn hoặc tạo Workspace"]
    B --> C["Tạo Dự án (Tên + Key)"]
    C --> D["Tạo Task / AI Breakdown"]
    D --> E["Kéo-thả Kanban & Theo dõi Tiến độ"]
```

1. **Đăng ký / Đăng nhập:** Truy cập `/login` hoặc `/register`. Hỗ trợ đăng nhập bằng **Email & Mật khẩu** hoặc một chạm qua **Google / GitHub**. Nếu quên mật khẩu, bấm **Quên mật khẩu** để tạo liên kết đặt lại an toàn.
2. **Tạo Workspace & Dự án:** Ở thanh điều hướng bên trái (Sidebar), chọn Workspace hoặc bấm **`+`** để tạo mới. Dưới mục **Dự án**, bấm **`+`** nhập Tên dự án và Mã viết tắt (`Key`, ví dụ `LF` → mã task tự động đánh số `LF-1`, `LF-2`...).
3. **Tạo công việc đầu tiên:** Bấm nút **Tạo việc** ở góc trên bên phải (hoặc bấm dấu **`+`** ở đầu mỗi cột Kanban). Nhập tiêu đề, chọn loại công việc (`Task`, `Story`, `Bug`, `Epic`), mức ưu tiên, người phụ trách và lưu lại.

> **Mẹo nhanh:** Bấm **Chia nhỏ AI** trên thanh Topbar, mô tả tính năng bằng 1–2 câu để Gemini tự động phân rã thành bộ Task + Subtask kèm Story Points.

---

## 2. Workspace & Phân quyền 5 cấp (RBAC Pro)

| Vai trò | Phạm vi & Quyền hạn chính |
|---|---|
| **OWNER** | Toàn quyền cao nhất: quản lý thành viên, cài đặt & xóa dự án, chuyển quyền Owner và xem Nhật ký kiểm toán (Audit Log). |
| **ADMIN** | Mời/gỡ thành viên, đổi vai trò (trừ Owner), tùy biến Custom Status/Issue Type/Workflow, khôi phục thùng rác và xem Audit Log. |
| **MANAGER** | Quản lý Sprint (tạo/bắt đầu/đóng Sprint), chỉnh sửa cài đặt dự án, tạo/sửa/xóa công việc và điều phối nhóm. |
| **MEMBER** | Tạo/cập nhật công việc, kéo-thả Kanban, bình luận, đính kèm tệp, ghi nhận Worklog và theo dõi task. |
| **VIEWER** | Chỉ xem dữ liệu, sử dụng bộ lọc, theo dõi (Watch) công việc và xem báo cáo — không thể chỉnh sửa hay xóa. |

- **Mời thành viên:** Bấm **Quản lý** ở mục *Thành viên* trên Sidebar → chọn vai trò → tạo liên kết mời (token có thời hạn) và gửi cho đồng đội.
- **Chuyển quyền & Audit Log:** Owner có thể chuyển quyền sở hữu cho Admin khác. Tab **Nhật ký kiểm toán** ghi lại đầy đủ mọi thao tác phân quyền và thay đổi cấu hình dự án.

---

## 3. Tùy biến Quy trình (Custom Statuses, Issue Types & Automation)

Mở **Cài đặt Dự án** (icon bánh răng trên Topbar):

1. **Custom Statuses (3 Preset 1 chạm hoặc tự thêm cột):**
   - Áp dụng nhanh **Kanban cơ bản (4 cột)**, **Phát triển phần mềm (6 cột: thêm Code Review & QA Testing)**, hoặc **Thiết kế & Nội dung**.
   - Mỗi cột gắn với một **Status Category** (`BACKLOG`, `UNSTARTED`, `STARTED`, `COMPLETED`), màu hiển thị riêng và giới hạn **WIP Limit**.
2. **Custom Issue Types & Markdown Template:**
   - Tự thêm loại công việc mới (ví dụ `Research`, `Design`, `Ops`) kèm mã viết tắt, màu badge và **mẫu Markdown mặc định** tự động điền khi tạo task mới.
3. **Workflow Guards & 4 luật Automation:**
   - **Guards:** Chặn chuyển sang Hoàn thành nếu còn Subtask chưa xong hoặc còn Blocker đang mở.
   - **Automation:** Tự chuyển sang Đang làm khi gán người phụ trách; tự hoàn thành task cha khi 100% Subtask xong; tự thông báo gỡ chặn khi Blocker hoàn thành.
4. **Đồng bộ toàn diện & Legacy Fallback:**
   - Mọi Custom Status & Issue Type đồng bộ xuyên suốt **Kanban, Task Detail, Create Task, List View, Bulk Actions, Analytics, Backlog và Timeline**. Nếu xóa 1 cột cũ, các task cũ vẫn hiện nhãn `(Đã xóa)` / `(Legacy)` trong dropdown để bạn chuyển đổi an toàn.

---

## 4. 8 Chế độ xem công việc & Bộ lọc thông minh

| Chế độ xem | Công dụng & Thao tác nổi bật |
|---|---|
| **Kanban Board** | Kéo-thả thẻ giữa các cột, cảnh báo vượt WIP Limit, bật/tắt lọc theo Active Sprint hoặc Toàn dự án. |
| **Backlog & Sprints** | Tạo Sprint, gán việc vào Sprint, Bắt đầu / Hoàn thành Sprint và tự động chuyển task chưa xong sang Sprint mới hoặc Backlog. |
| **List View** | Bảng dữ liệu mật độ cao: đổi trạng thái tại chỗ, chọn nhiều dòng để dùng **Bulk Actions** (đổi trạng thái, ưu tiên, Sprint, xóa hàng loạt) và **Nhập / Xuất CSV**. |
| **Calendar View** | Lịch tháng trực quan: bấm ô ngày để tạo nhanh task hoặc **kéo-thả thẻ trực tiếp sang ngày khác** để dời hạn chót. |
| **Timeline / Gantt** | Thanh tiến độ `Start Date → Due Date`, hỗ trợ zoom `14 / 30 / 60 ngày`, vạch đỏ Hôm nay và màu thanh theo Custom Status. |
| **My Tasks** | Tự động lọc các công việc đang giao cho chính bạn. |
| **Analytics & Workload** | KPI Strip, biểu đồ phân bố trạng thái động, Velocity, Burndown, Burnup (cảnh báo Scope Creep), Cycle & Lead Time, AI Summary và bảng **Workload & Capacity** cảnh báo quá tải thành viên. |
| **Activity Log** | Dòng thời gian ghi lại mọi thao tác thay đổi công việc trong dự án. |

- **Saved Views:** Bấm nút **Bộ lọc**, chọn các điều kiện lọc mong muốn rồi bấm **Lưu chế độ xem** để ghim lên Sidebar (riêng tư hoặc chia sẻ cho cả nhóm).

---

## 5. Quản lý Chi tiết Công việc (Task Detail Pro)

- **Subtasks nâng cao:** Tạo việc con kèm **Người phụ trách (Assignee)** và **Hạn chót (Due Date)** riêng; việc con quá hạn tự tô đỏ cảnh báo.
- **Watchers (Người theo dõi):** Bấm nút **Theo dõi (icon con mắt)** trên góc phải Task Detail để nhận thông báo tự động khi task đổi trạng thái hoặc có bình luận mới.
- **Liên kết phụ thuộc (Task Links):** Gắn quan hệ `BLOCKS`, `IS_BLOCKED_BY`, `RELATES_TO`, `DUPLICATES`; task bị chặn hiển thị badge cảnh báo đỏ trên toàn bộ Board/List.
- **Bình luận Markdown & `@mention`:** Hỗ trợ định dạng Markdown và gõ `@` để nhắc tên thành viên, gửi thông báo tới chuông trên Topbar.
- **Tệp đính kèm (Cloudinary):** Tải ảnh và tài liệu lên đám mây an toàn, xem và tải trực tiếp ngay trong task.
- **Worklog & Persistent Timer:** Bấm **Bấm giờ (Start)** để đo thời gian làm việc thực tế. Bộ đếm được lưu bền vững qua `localStorage` (không mất khi đóng modal hay F5) và hiện **mini pill đếm giờ trên Topbar** để dừng và lưu Worklog từ bất kỳ màn hình nào.
- **Thùng rác 30 ngày:** Task bị xóa có thể khôi phục lại qua biểu tượng Thùng rác trên Topbar.

---

## 6. Bộ công cụ Trợ lý AI (Copilot, Breakdown & Toolbar)

- **AI Task Breakdown:** Mô tả tính năng bằng ngôn ngữ tự nhiên → AI tách thành danh sách Task, Story Points, mức ưu tiên và Subtasks để tạo hàng loạt.
- **AI Copilot Drawer (`Alt + A`):** Hỏi đáp trực tiếp về tiến độ, điểm nghẽn, công việc quá hạn hoặc yêu cầu AI tạo/cập nhật task (mọi thao tác ghi dữ liệu đều yêu cầu người dùng bấm **Xác nhận**).
- **Task AI Toolbar:** Ngay trong Task Detail — chuẩn hóa mô tả kỹ thuật, tự gợi ý checklist Subtask, hoặc tóm tắt thảo luận dài.
- **AI Executive Summary:** Trong tab Analytics — tạo báo cáo tóm tắt sức khỏe dự án dạng stream thời gian thực.

---

## 7. Cá nhân hóa, Ngôn ngữ & Bố cục làm việc

- **Hồ sơ cá nhân 3 tab:** Bấm vào tên bạn ở chân Sidebar để cập nhật chức danh, phòng ban, múi giờ, tải ảnh đại diện lên Cloudinary và xem tổng quan công việc cá nhân.
- **Light Mode & Dark Mode:** Mặc định Light Mode tối ưu đọc lâu; chuyển nhanh bằng nút Mặt trăng / Mặt trời ở chân Sidebar.
- **Song ngữ 100% EN ⇄ VI:** Chuyển đổi tức thì toàn bộ giao diện, định dạng ngày giờ và trang hướng dẫn `/guide` qua nút **VI / EN** trên Topbar.
- **Thu gọn Sidebar (`Ctrl + B`):** Ẩn thanh điều hướng trái trên desktop để mở rộng tối đa diện tích Kanban/Timeline.

---

## 8. Bảng Phím tắt & Câu hỏi thường gặp (FAQ)

### Phím tắt nhanh
| Phím tắt | Chức năng |
|---|---|
| `Ctrl + K` / `Cmd + K` | Mở **Command Palette** (tìm dự án, công việc, tạo task, đổi giao diện, mở `/guide`). |
| `Ctrl + B` / `Cmd + B` | Thu gọn hoặc mở rộng Sidebar bên trái trên desktop. |
| `Alt + A` | Mở / đóng ngăn kéo **AI Copilot**. |
| `Esc` | Đóng nhanh hộp thoại / modal đang mở. |

### Câu hỏi thường gặp (FAQ)
1. **Không chuyển được task sang Hoàn thành (Done)?**  
   Kiểm tra xem dự án có đang bật **Workflow Guard** trong *Project Settings* hay không (còn Subtask chưa hoàn thành hoặc còn Blocker đang mở).
2. **Đóng Task Detail hoặc F5 có bị mất đồng hồ bấm giờ Worklog không?**  
   Không — bộ đếm lưu bền vững trên trình duyệt và hiển thị trực tiếp trên thanh Topbar để bạn bấm Dừng & lưu bất cứ lúc nào.
3. **Xóa cột Custom Status thì task cũ đi đâu?**  
   Không mất dữ liệu — task vẫn hiển thị ở List View, Analytics (`Khác (Đã xóa)`), và trong Task Detail dropdown vẫn hiện nhãn `(Đã xóa)` để bạn chuyển sang cột mới.
4. **Xem ai đang bị quá tải công việc ở đâu?**  
   Mở tab **Analytics → Workload & Capacity**, chuyển phạm vi *Sprint hiện tại / Toàn dự án* và đơn vị *Giờ (mặc định 40h) / Story Points (mặc định 20 SP)*.
