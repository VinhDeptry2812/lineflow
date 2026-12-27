// Dữ liệu nội dung Hướng dẫn sử dụng LineFlow AI song ngữ (EN ⇄ VI) gồm 8 chương từ A–Z

export interface GuideTable {
  headers: string[];
  rows: string[][];
}

export interface GuideFaq {
  q: string;
  a: string;
}

export interface GuideSection {
  id: string;
  badge: string;
  title: string;
  summary: string;
  keywords: string[];
  steps?: Array<{ title: string; detail: string }>;
  highlights?: Array<{ label: string; desc: string }>;
  table?: GuideTable;
  tip?: string;
  faqs?: GuideFaq[];
}

export interface GuideLocaleData {
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  noSearchResults: string;
  tocTitle: string;
  backToWorkspace: string;
  openSignIn: string;
  chaptersCountLabel: string;
  sections: GuideSection[];
}

export const GUIDE_CONTENT: Record<"vi" | "en", GuideLocaleData> = {
  vi: {
    heroTitle: "Hướng dẫn sử dụng LineFlow AI",
    heroSubtitle:
      "Tài liệu chi tiết từ A–Z giúp bạn làm chủ toàn bộ quy trình quản lý dự án, Agile Scrum/Kanban, tùy biến trạng thái, theo dõi tải công việc và trợ lý AI.",
    searchPlaceholder: "Tìm nhanh hướng dẫn (vd: RBAC, custom status, timer, AI, phím tắt...)",
    noSearchResults: "Không tìm thấy mục nào khớp từ khóa. Hãy thử từ khóa ngắn hơn.",
    tocTitle: "Mục lục nhanh",
    backToWorkspace: "Mở Workspace",
    openSignIn: "Đăng nhập",
    chaptersCountLabel: "8 chương đầy đủ",
    sections: [
      {
        id: "quick-start",
        badge: "Chương 1",
        title: "Bắt đầu nhanh trong 5 phút (Quick Start)",
        summary:
          "Tạo tài khoản, khởi tạo Workspace đầu tiên và đưa công việc lên bảng Kanban chỉ trong vài thao tác.",
        keywords: [
          "bat dau",
          "quick start",
          "dang ky",
          "dang nhap",
          "google",
          "github",
          "quen mat khau",
          "workspace",
          "du an",
        ],
        steps: [
          {
            title: "Đăng ký hoặc đăng nhập tài khoản",
            detail:
              "Truy cập /login hoặc /register. Bạn có thể đăng nhập bằng Email & Mật khẩu hoặc một chạm qua Google / GitHub. Nếu quên mật khẩu, bấm 'Quên mật khẩu' để tạo liên kết đặt lại an toàn.",
          },
          {
            title: "Tạo hoặc chọn Workspace & Dự án",
            detail:
              "Ở thanh điều hướng bên trái (Sidebar), chọn Workspace hiện có hoặc bấm dấu '+' để tạo Workspace mới. Bên dưới mục Dự án, bấm '+' nhập Tên dự án và Mã viết tắt (Key, ví dụ LF → mã task tự động là LF-1, LF-2...).",
          },
          {
            title: "Tạo công việc đầu tiên",
            detail:
              "Bấm nút 'Tạo việc' màu xanh ở góc trên bên phải (hoặc bấm dấu '+' ở đầu mỗi cột Kanban). Điền tiêu đề, chọn loại công việc (Task / Story / Bug / Epic), mức ưu tiên, người phụ trách và lưu lại.",
          },
        ],
        tip: "Mẹo: Bạn có thể bấm nút 'Chia nhỏ AI' ngay trên thanh trên cùng để mô tả ý tưởng bằng vài dòng và để AI tự sinh bộ task + subtask có sẵn Story Points.",
      },
      {
        id: "workspace-rbac",
        badge: "Chương 2",
        title: "Workspace & Phân quyền 5 cấp (RBAC Pro)",
        summary:
          "Quản trị thành viên chặt chẽ theo 5 vai trò phân cấp, mời nhanh bằng đường dẫn token và theo dõi Nhật ký kiểm toán.",
        keywords: [
          "rbac",
          "phan quyen",
          "role",
          "owner",
          "admin",
          "manager",
          "member",
          "viewer",
          "moi thanh vien",
          "audit log",
        ],
        table: {
          headers: ["Vai trò", "Phạm vi & Quyền hạn chính"],
          rows: [
            [
              "OWNER",
              "Toàn quyền cao nhất trong Workspace: quản lý thành viên, cài đặt dự án, xóa dự án, chuyển quyền Owner và xem Nhật ký kiểm toán (Audit Log).",
            ],
            [
              "ADMIN",
              "Mời/gỡ thành viên, đổi vai trò (trừ Owner), cấu hình Custom Statuses/Issue Types/Workflow, khôi phục thùng rác và xem Audit Log.",
            ],
            [
              "MANAGER",
              "Quản lý Sprint (tạo/bắt đầu/đóng Sprint), chỉnh sửa cài đặt dự án, tạo/sửa/xóa công việc và điều phối nhóm.",
            ],
            [
              "MEMBER",
              "Tạo và cập nhật công việc, kéo-thả Kanban, bình luận, đính kèm tệp, ghi nhận Worklog và theo dõi task.",
            ],
            [
              "VIEWER",
              "Chỉ xem dữ liệu dự án, dùng bộ lọc, theo dõi (Watch) công việc và xem báo cáo — không thể chỉnh sửa hay xóa.",
            ],
          ],
        },
        steps: [
          {
            title: "Mời thành viên vào Workspace",
            detail:
              "Bấm 'Quản lý' ở mục Thành viên trên Sidebar → chọn vai trò mong muốn → tạo liên kết mời (token có thời hạn) và gửi cho đồng đội truy cập để gia nhập ngay.",
          },
          {
            title: "Chuyển quyền Owner & Xem Audit Log",
            detail:
              "Trong hộp thoại Thành viên, Owner có thể chuyển quyền sở hữu cho Admin khác. Tab Nhật ký kiểm toán ghi lại mọi thay đổi quan trọng về phân quyền và cấu hình dự án.",
          },
        ],
      },
      {
        id: "custom-workflow",
        badge: "Chương 3",
        title: "Tùy biến Quy trình (Custom Status, Issue Type & Automation)",
        summary:
          "Mở rộng linh hoạt cột trạng thái, loại công việc kèm mẫu Markdown riêng, giới hạn WIP và tự động hóa quy trình.",
        keywords: [
          "custom status",
          "trang thai",
          "issue type",
          "workflow",
          "preset",
          "wip limit",
          "automation",
          "guard",
          "template",
          "legacy",
        ],
        steps: [
          {
            title: "Mở Cài đặt Dự án (Project Settings)",
            detail:
              "Bấm biểu tượng bánh răng trên thanh Topbar → chuyển sang tab Trạng thái & Loại công việc hoặc tab Workflow & Automation.",
          },
          {
            title: "Áp dụng nhanh 3 bộ Preset hoặc tự thêm cột",
            detail:
              "Chọn nhanh Kanban cơ bản (4 cột), Phát triển phần mềm (6 cột có Code Review & QA Testing), hoặc Thiết kế & Nội dung. Mỗi cột gắn với 1 Status Category (BACKLOG / UNSTARTED / STARTED / COMPLETED), màu riêng và giới hạn WIP.",
          },
          {
            title: "Tùy biến Issue Type & Markdown Template",
            detail:
              "Thêm loại công việc mới (ví dụ Research, Ops, Design) kèm nhãn viết tắt, màu badge và mẫu mô tả Markdown. Khi tạo task mới và chọn loại này, mẫu Markdown sẽ tự động điền vào ô mô tả.",
          },
          {
            title: "Bật Workflow Guards & 4 luật Automation",
            detail:
              "Chặn chuyển sang Hoàn thành nếu còn Subtask chưa xong hoặc còn Blocker đang mở; tự chuyển sang Đang làm khi gán người phụ trách; tự hoàn thành task cha khi 100% việc con đã xong; và tự thông báo gỡ chặn.",
          },
        ],
        tip: "Mọi thay đổi Custom Status & Issue Type đều tự động đồng bộ trên Kanban, Task Detail, Create Task, List View, Bulk Actions, Analytics và Timeline. Nếu bạn xóa một cột cũ mà vẫn còn task mang mã đó, dropdown sẽ hiển thị nhãn '(Đã xóa)' để bạn dễ chuyển sang cột mới.",
      },
      {
        id: "views-filters",
        badge: "Chương 4",
        title: "8 Chế độ xem công việc & Bộ lọc thông minh",
        summary:
          "Chuyển đổi linh hoạt giữa 8 góc nhìn chuyên biệt cho từng vai trò và lưu lại bộ lọc thường dùng thành Saved Views.",
        keywords: [
          "kanban",
          "backlog",
          "sprint",
          "list",
          "bulk action",
          "csv",
          "calendar",
          "timeline",
          "gantt",
          "my tasks",
          "analytics",
          "workload",
          "activity",
          "saved view",
          "bo loc",
        ],
        table: {
          headers: ["Chế độ xem", "Công dụng & Thao tác nổi bật"],
          rows: [
            [
              "Kanban Board",
              "Kéo-thả thẻ giữa các cột trạng thái, cảnh báo vượt WIP Limit, chuyển nhanh giữa Sprint hiện tại và Toàn bộ dự án.",
            ],
            [
              "Backlog & Sprints",
              "Tạo chu kỳ Sprint, kéo task vào Sprint, Bắt đầu / Hoàn thành Sprint và tự động chuyển task chưa xong sang Sprint tiếp theo hoặc Backlog.",
            ],
            [
              "List View",
              "Bảng danh sách mật độ cao: đổi trạng thái từng dòng, tick chọn nhiều dòng để mở thanh Bulk Actions (đổi trạng thái, ưu tiên, Sprint, xóa hàng loạt) và Nhập/Xuất CSV.",
            ],
            [
              "Calendar View",
              "Xem hạn chót theo lịch tháng, bấm vào ô ngày để tạo nhanh task và kéo-thả trực tiếp thẻ sang ngày khác để dời hạn.",
            ],
            [
              "Timeline / Gantt",
              "Xem thanh thời gian từ Start Date → Due Date với 3 mức zoom (14 / 30 / 60 ngày), vạch đỏ Hôm nay và màu thanh theo Custom Status.",
            ],
            [
              "My Tasks",
              "Lọc tự động chỉ hiển thị những công việc đang giao cho chính bạn.",
            ],
            [
              "Analytics & Workload",
              "Bento KPI Strip, biểu đồ trạng thái, Velocity, Burndown, Burnup (cảnh báo Scope Creep), Cycle/Lead Time, tóm tắt AI và bảng Workload & Capacity cảnh báo quá tải thành viên.",
            ],
            [
              "Activity Log",
              "Theo dõi toàn bộ nhật ký thay đổi công việc trong dự án theo thời gian thực.",
            ],
          ],
        },
        tip: "Bấm nút 'Bộ lọc' để lọc sâu theo Trạng thái, Ưu tiên, Loại việc, Epic, Nhãn, Người phụ trách hoặc Quá hạn — sau đó bấm 'Lưu chế độ xem' để ghim bộ lọc đó lên Sidebar (dùng riêng hoặc chia sẻ cho cả nhóm).",
      },
      {
        id: "task-detail",
        badge: "Chương 5",
        title: "Quản lý Chi tiết Công việc (Task Detail Pro)",
        summary:
          "Làm việc chuyên sâu trên từng đầu việc: Subtask có người phụ trách & hạn chót, Watchers, Phụ thuộc, Bình luận @mention, Tệp đính kèm và Bấm giờ Worklog.",
        keywords: [
          "task detail",
          "subtask",
          "watcher",
          "theo doi",
          "blocker",
          "link",
          "comment",
          "mention",
          "cloudinary",
          "file",
          "worklog",
          "timer",
          "bam gio",
          "trash",
          "thung rac",
        ],
        highlights: [
          {
            label: "Subtasks nâng cao",
            desc: "Thêm việc con kèm Người phụ trách (Assignee) và Hạn chót (Due Date) riêng; việc con quá hạn sẽ tự tô đỏ cảnh báo.",
          },
          {
            label: "Watchers (Theo dõi)",
            desc: "Bấm nút 'Theo dõi' (biểu tượng con mắt) ở góc trên Task Detail để nhận thông báo mỗi khi task đổi trạng thái hoặc có bình luận mới.",
          },
          {
            label: "Liên kết phụ thuộc (Task Links)",
            desc: "Gắn quan hệ Chặn (BLOCKS), Bị chặn bởi (IS_BLOCKED_BY), Liên quan (RELATES_TO) hoặc Trùng lặp (DUPLICATES). Task đang bị chặn sẽ hiện badge cảnh báo đỏ.",
          },
          {
            label: "Bình luận Markdown & @mention",
            desc: "Soạn thảo có định dạng Markdown, gõ '@' để nhắc tên đồng đội và tự động bắn thông báo tới chuông thông báo.",
          },
          {
            label: "Tệp đính kèm (Cloudinary)",
            desc: "Tải ảnh, tài liệu PDF/Office lên lưu trữ đám mây an toàn và xem/tải trực tiếp ngay trong task.",
          },
          {
            label: "Worklog & Persistent Timer",
            desc: "Bấm 'Bấm giờ' để đo thời gian làm việc thực tế. Bộ đếm được lưu bền vững (không mất khi đóng modal hay F5) và hiển thị mini pill ngay trên Topbar để dừng & lưu nhanh.",
          },
          {
            label: "Thùng rác 30 ngày (Soft Delete)",
            desc: "Task bị xóa sẽ nằm trong Thùng rác (icon thùng rác trên Topbar) để Admin/Manager khôi phục lại bất cứ lúc nào.",
          },
        ],
      },
      {
        id: "ai-suite",
        badge: "Chương 6",
        title: "Bộ công cụ Trợ lý AI (Copilot, Breakdown & Toolbar)",
        summary:
          "Tăng tốc lập kế hoạch và xử lý công việc với Gemini AI hiểu ngữ cảnh dự án nhưng luôn tôn trọng quyền xác nhận của con người.",
        keywords: [
          "ai",
          "copilot",
          "breakdown",
          "gemini",
          "chia nho",
          "tom tat",
          "summary",
          "toolbar",
          "alt+a",
        ],
        highlights: [
          {
            label: "AI Task Breakdown",
            desc: "Bấm 'Chia nhỏ AI' trên Topbar, nhập mục tiêu tính năng → AI phân rã thành danh sách Task, Story Points, mức ưu tiên và Subtasks để bạn chọn và tạo hàng loạt.",
          },
          {
            label: "AI Copilot Drawer (Alt + A)",
            desc: "Trò chuyện trực tiếp về tình hình dự án, hỏi task nào đang kẹt/quá hạn, hoặc yêu cầu AI tạo/cập nhật task (mọi hành động ghi dữ liệu đều hiển thị thẻ xác nhận trước khi thực thi).",
          },
          {
            label: "Task AI Toolbar",
            desc: "Ngay bên trong Task Detail: viết lại mô tả chuẩn kỹ thuật, tự gợi ý checklist Subtask, hoặc tóm tắt nhanh chuỗi bình luận dài.",
          },
          {
            label: "AI Executive Summary",
            desc: "Trong tab Analytics, bấm 'Tạo tóm tắt AI' để nhận báo cáo sức khỏe dự án, tiến độ Sprint và cảnh báo rủi ro dạng stream trực tiếp.",
          },
        ],
      },
      {
        id: "personalization",
        badge: "Chương 7",
        title: "Cá nhân hóa, Ngôn ngữ & Bố cục làm việc",
        summary:
          "Tinh chỉnh hồ sơ cá nhân, giao diện sáng/tối, song ngữ Anh–Việt và không gian hiển thị rộng tối đa.",
        keywords: [
          "profile",
          "ho so",
          "avatar",
          "dark mode",
          "light mode",
          "ngon ngu",
          "tieng anh",
          "tieng viet",
          "sidebar",
          "thu gon",
          "ctrl+b",
        ],
        highlights: [
          {
            label: "Hồ sơ cá nhân 3 tab",
            desc: "Bấm vào tên của bạn ở góc dưới bên trái Sidebar để cập nhật chức danh, phòng ban, múi giờ, đổi ảnh đại diện (Cloudinary) và xem tổng quan việc của bạn.",
          },
          {
            label: "Light Mode & Dark Mode",
            desc: "Mặc định Light Mode sắc nét cho công việc văn phòng; bấm biểu tượng Mặt trăng / Mặt trời ở chân Sidebar để chuyển đổi tức thì.",
          },
          {
            label: "Song ngữ 100% EN ⇄ VI",
            desc: "Bấm nút chuyển ngôn ngữ VI / EN trên Topbar để đổi toàn bộ giao diện, lịch, biểu đồ và định dạng ngày giờ mà không cần tải lại trang.",
          },
          {
            label: "Thu gọn Sidebar (Ctrl + B)",
            desc: "Bấm biểu tượng thu gọn đầu Sidebar hoặc nhấn Ctrl+B (Cmd+B trên Mac) để ẩn thanh trái, mở rộng tối đa không gian cho Kanban và Timeline.",
          },
        ],
      },
      {
        id: "shortcuts-faq",
        badge: "Chương 8",
        title: "Bảng Phím tắt & Câu hỏi thường gặp (FAQ)",
        summary:
          "Các tổ hợp phím giúp thao tác nhanh như chuyên gia và lời giải đáp nhanh cho các tình huống hay gặp.",
        keywords: [
          "phim tat",
          "shortcut",
          "ctrl+k",
          "ctrl+b",
          "alt+a",
          "esc",
          "faq",
          "hoi dap",
          "loi",
        ],
        table: {
          headers: ["Phím tắt", "Chức năng"],
          rows: [
            ["Ctrl + K (hoặc Cmd + K)", "Mở Command Palette — tìm nhanh dự án, công việc, tạo task hoặc mở trang Hướng dẫn."],
            ["Ctrl + B (hoặc Cmd + B)", "Thu gọn hoặc mở rộng thanh Sidebar bên trái trên màn hình máy tính."],
            ["Alt + A", "Mở hoặc đóng ngăn kéo trợ lý AI Copilot."],
            ["Esc", "Đóng nhanh Modal chi tiết công việc, hộp thoại cài đặt hoặc menu đang mở."],
          ],
        },
        faqs: [
          {
            q: "Tại sao tôi không thể chuyển một công việc sang cột Hoàn thành (Done)?",
            a: "Dự án có thể đang bật Workflow Guard (trong Project Settings → Workflow). Hãy kiểm tra xem task còn Subtask nào chưa tick xong hoặc còn liên kết 'Bị chặn bởi' (IS_BLOCKED_BY) chưa hoàn thành hay không.",
          },
          {
            q: "Đóng hộp thoại chi tiết task hoặc tải lại trang có làm mất bộ đếm giờ Timer không?",
            a: "Không. Bộ đếm giờ được lưu bền vững trên trình duyệt và hiển thị trực tiếp dưới dạng mini pill ở thanh Topbar. Bạn có thể bấm nút Dừng (Stop) ngay trên Topbar để lưu giờ vào Worklog.",
          },
          {
            q: "Tôi xóa nhầm cột Custom Status thì các công việc cũ trong cột đó có bị mất không?",
            a: "Không hề bị mất dữ liệu. Các công việc đó vẫn tồn tại trong List View, Analytics (mục 'Khác (Đã xóa)') và khi mở Task Detail, dropdown trạng thái vẫn hiển thị nhãn '(Đã xóa)' để bạn chọn chuyển sang cột mới.",
          },
          {
            q: "Làm sao để biết thành viên nào trong nhóm đang bị quá tải công việc?",
            a: "Mở tab Analytics → cuộn xuống bảng 'Workload & Capacity'. Bạn có thể xem theo Sprint hiện tại hoặc Toàn dự án, tính theo Giờ ước lượng (mặc định ngưỡng 40h) hoặc Story Points (mặc định 20 SP). Thành viên vượt 100% sẽ được đánh dấu đỏ 'Quá tải'.",
          },
        ],
      },
    ],
  },
  en: {
    heroTitle: "LineFlow AI User Guide",
    heroSubtitle:
      "A complete A–Z manual to master workspaces, 5-tier RBAC, custom statuses & workflows, 8 work views, advanced task tracking, workload capacity, and AI assistants.",
    searchPlaceholder: "Search guide (e.g., RBAC, custom status, timer, AI, shortcuts...)",
    noSearchResults: "No sections match your search. Try a shorter keyword.",
    tocTitle: "On this page",
    backToWorkspace: "Open Workspace",
    openSignIn: "Sign in",
    chaptersCountLabel: "8 complete chapters",
    sections: [
      {
        id: "quick-start",
        badge: "Chapter 1",
        title: "5-Minute Quick Start",
        summary:
          "Sign in, spin up your first Workspace & Project, and place your first task on the Kanban board in minutes.",
        keywords: [
          "quick start",
          "sign up",
          "login",
          "google",
          "github",
          "forgot password",
          "workspace",
          "project",
        ],
        steps: [
          {
            title: "Sign up or sign in",
            detail:
              "Visit /login or /register. Sign in with Email & Password or one-click Google / GitHub OAuth. Use 'Forgot password' anytime to generate a secure reset link.",
          },
          {
            title: "Create or switch Workspace & Project",
            detail:
              "In the left Sidebar, choose a workspace or click '+' to create one. Under Projects, click '+' to enter a Project Name and short Key (e.g., LF → auto-generated codes LF-1, LF-2...).",
          },
          {
            title: "Create your first task",
            detail:
              "Click the green 'New Task' button in the top-right corner (or '+' on any Kanban column). Add a title, issue type (Task / Story / Bug / Epic), priority, and assignee.",
          },
        ],
        tip: "Tip: Click 'AI Breakdown' in the topbar to describe a feature in plain text and let Gemini generate structured tasks, story points, and subtasks automatically.",
      },
      {
        id: "workspace-rbac",
        badge: "Chapter 2",
        title: "Workspaces & 5-Tier RBAC Permissions",
        summary:
          "Manage team access with 5 granular roles, token-based invite links, ownership transfer, and an immutable Audit Log.",
        keywords: [
          "rbac",
          "permissions",
          "role",
          "owner",
          "admin",
          "manager",
          "member",
          "viewer",
          "invite",
          "audit log",
        ],
        table: {
          headers: ["Role", "Scope & Key Capabilities"],
          rows: [
            [
              "OWNER",
              "Full control over the workspace: manage members, project settings, delete projects, transfer ownership, and inspect Audit Logs.",
            ],
            [
              "ADMIN",
              "Invite/remove members, change roles (except Owner), customize Statuses/Issue Types/Workflows, restore trash, and inspect Audit Logs.",
            ],
            [
              "MANAGER",
              "Manage Sprints (create/start/complete), edit project settings, and coordinate tasks across the team.",
            ],
            [
              "MEMBER",
              "Create & edit tasks, drag-and-drop on Kanban, comment, upload files, log work hours, and watch tasks.",
            ],
            [
              "VIEWER",
              "Read-only access to boards, filters, analytics, and watching tasks — cannot edit or delete items.",
            ],
          ],
        },
        steps: [
          {
            title: "Invite teammates via secure link",
            detail:
              "Click 'Manage' in the Sidebar Members section → pick a role → generate a time-limited invitation link and share it with teammates.",
          },
          {
            title: "Ownership transfer & Audit Log",
            detail:
              "Owners can transfer ownership to another Admin from the Members modal. The Audit Log records role changes, invitations, and schema updates.",
          },
        ],
      },
      {
        id: "custom-workflow",
        badge: "Chapter 3",
        title: "Custom Statuses, Issue Types & Workflow Automation",
        summary:
          "Tailor board columns, custom issue types with Markdown templates, WIP limits, transition guards, and automation rules per project.",
        keywords: [
          "custom status",
          "issue type",
          "workflow",
          "preset",
          "wip limit",
          "automation",
          "guard",
          "template",
          "legacy",
        ],
        steps: [
          {
            title: "Open Project Settings",
            detail:
              "Click the gear icon in the Topbar → navigate to Statuses & Issue Types or Workflow & Automation.",
          },
          {
            title: "Apply a 1-click preset or build custom columns",
            detail:
              "Pick Standard Kanban (4 cols), Software Delivery (6 cols with Code Review & QA Testing), or Design & Content. Each status maps to a Status Category (BACKLOG / UNSTARTED / STARTED / COMPLETED), color, and optional WIP limit.",
          },
          {
            title: "Create Custom Issue Types & Markdown Templates",
            detail:
              "Define custom types (e.g., Research, Ops, Design) with short badges, colors, and a default Markdown template that auto-fills when creating a task.",
          },
          {
            title: "Enable Workflow Guards & 4 Automation Rules",
            detail:
              "Prevent moving to Completed while subtasks or blockers remain open; auto-move to Started on assignment; auto-complete parent task when 100% of subtasks finish; and auto-notify when blockers clear.",
          },
        ],
        tip: "Custom Statuses & Issue Types stay 100% synced across Kanban, Task Detail, Create Task, List View, Bulk Actions, Analytics, and Timeline. If a column is removed later, older tasks show a '(Legacy)' label in dropdowns so you can cleanly reassign them.",
      },
      {
        id: "views-filters",
        badge: "Chapter 4",
        title: "8 Work Views & Smart Saved Filters",
        summary:
          "Switch seamlessly across 8 specialized views and pin reusable filter presets to your Sidebar as Saved Views.",
        keywords: [
          "kanban",
          "backlog",
          "sprint",
          "list",
          "bulk action",
          "csv",
          "calendar",
          "timeline",
          "gantt",
          "my tasks",
          "analytics",
          "workload",
          "activity",
          "saved view",
          "filter",
        ],
        table: {
          headers: ["View", "Purpose & Highlights"],
          rows: [
            [
              "Kanban Board",
              "Drag-and-drop cards across columns, WIP limit warnings, and one-click toggle between Active Sprint and All Tasks.",
            ],
            [
              "Backlog & Sprints",
              "Plan Sprints, assign issues, Start/Complete Sprints, and carry over unfinished tasks to the next Sprint or Backlog.",
            ],
            [
              "List View",
              "High-density table with inline status switching, multi-select Floating Bulk Actions (status, priority, Sprint, delete), and CSV Import/Export.",
            ],
            [
              "Calendar View",
              "Monthly due-date grid; click any day to quick-create a task or drag cards directly onto another day to reschedule.",
            ],
            [
              "Timeline / Gantt",
              "Horizontal Start Date → Due Date bars with 14/30/60-day zoom, Today marker, and dynamic Custom Status bar colors.",
            ],
            [
              "My Tasks",
              "Focused list showing only tasks assigned to you.",
            ],
            [
              "Analytics & Workload",
              "KPI strip, custom status distribution, Velocity, Burndown, Burnup (Scope Creep alert), Cycle/Lead Time, AI Summary, and Workload & Capacity overload detection.",
            ],
            [
              "Activity Log",
              "Chronological audit feed of every task change across the project.",
            ],
          ],
        },
        tip: "Click 'Filters' to combine Status, Priority, Issue Type, Epic, Label, Assignee, and Overdue filters — then click 'Save View' to pin it to your Sidebar (personal or shared).",
      },
      {
        id: "task-detail",
        badge: "Chapter 5",
        title: "Task Detail Pro: Subtasks, Watchers, Links & Timer",
        summary:
          "Everything needed for day-to-day execution inside a single Jira-grade modal.",
        keywords: [
          "task detail",
          "subtask",
          "watcher",
          "blocker",
          "link",
          "comment",
          "mention",
          "cloudinary",
          "file",
          "worklog",
          "timer",
          "trash",
        ],
        highlights: [
          {
            label: "Enhanced Subtasks",
            desc: "Assign an individual owner and due date to each subtask; overdue subtasks highlight automatically in red.",
          },
          {
            label: "Watchers",
            desc: "Click the 'Watch' (eye icon) button in the Task Detail header to receive notifications on status changes and new comments without being the assignee.",
          },
          {
            label: "Task Dependencies (Links)",
            desc: "Connect tasks via BLOCKS, IS_BLOCKED_BY, RELATES_TO, or DUPLICATES. Unresolved blockers surface warning badges across views.",
          },
          {
            label: "Markdown Comments & @mentions",
            desc: "Format discussions with Markdown and type '@' to mention teammates and trigger in-app notifications.",
          },
          {
            label: "Cloud Attachments (Cloudinary)",
            desc: "Upload screenshots, PDFs, and specs securely to Cloudinary and preview or download them directly.",
          },
          {
            label: "Worklog & Persistent Timer",
            desc: "Start a live timer inside any task. It persists across modal closes and page reloads, showing a live mini pill in the Topbar so you can stop and log hours from anywhere.",
          },
          {
            label: "30-Day Soft-Delete Trash",
            desc: "Deleted tasks move to Trash (topbar icon) so Admins/Managers can restore them safely.",
          },
        ],
      },
      {
        id: "ai-suite",
        badge: "Chapter 6",
        title: "AI Assistant Suite (Copilot, Breakdown & Toolbar)",
        summary:
          "Accelerate planning and triage with context-aware Gemini AI and human-in-the-loop action confirmations.",
        keywords: [
          "ai",
          "copilot",
          "breakdown",
          "gemini",
          "summary",
          "toolbar",
          "alt+a",
        ],
        highlights: [
          {
            label: "AI Task Breakdown",
            desc: "Click 'AI Breakdown' in the Topbar, describe a goal, and let AI draft tasks with Story Points, priorities, and subtasks for bulk creation.",
          },
          {
            label: "AI Copilot Drawer (Alt + A)",
            desc: "Ask about bottlenecks, overdue work, or request task mutations — every write action shows a confirmation card before executing.",
          },
          {
            label: "Task AI Toolbar",
            desc: "Inside Task Detail: polish technical descriptions, auto-generate subtask checklists, or summarize long comment threads.",
          },
          {
            label: "AI Executive Summary",
            desc: "In Analytics, click 'Generate AI Summary' to stream a real-time project health brief and risk assessment.",
          },
        ],
      },
      {
        id: "personalization",
        badge: "Chapter 7",
        title: "Personalization, Bilingual UI & Layout",
        summary:
          "Customize your profile, theme, language, and workspace density to match how you work best.",
        keywords: [
          "profile",
          "avatar",
          "dark mode",
          "light mode",
          "language",
          "english",
          "vietnamese",
          "sidebar",
          "collapse",
          "ctrl+b",
        ],
        highlights: [
          {
            label: "3-Tab Work Profile",
            desc: "Click your name at the bottom-left of the Sidebar to update job title, department, timezone, upload a Cloudinary avatar, and view your work summary.",
          },
          {
            label: "Light & Dark Mode",
            desc: "Crisp Light Mode by default; toggle Dark Mode anytime from the Sun/Moon button in the Sidebar footer.",
          },
          {
            label: "100% Bilingual EN ⇄ VI",
            desc: "Use the Topbar language switcher to flip the entire UI, dates, charts, and this guide between English and Vietnamese instantaneously.",
          },
          {
            label: "Collapsible Sidebar (Ctrl + B)",
            desc: "Collapse the left sidebar on desktop via the toggle button or Ctrl+B (Cmd+B on Mac) for maximum Kanban and Timeline width.",
          },
        ],
      },
      {
        id: "shortcuts-faq",
        badge: "Chapter 8",
        title: "Keyboard Shortcuts & FAQ",
        summary:
          "Speed up daily navigation with keyboard shortcuts and quick answers to common questions.",
        keywords: [
          "shortcut",
          "keyboard",
          "ctrl+k",
          "ctrl+b",
          "alt+a",
          "esc",
          "faq",
          "help",
        ],
        table: {
          headers: ["Shortcut", "Action"],
          rows: [
            ["Ctrl + K (or Cmd + K)", "Open Command Palette — jump to projects, tasks, create a task, or open User Guide."],
            ["Ctrl + B (or Cmd + B)", "Collapse or expand the left Sidebar on desktop."],
            ["Alt + A", "Toggle the AI Copilot Drawer."],
            ["Esc", "Close active modals, drawers, or popovers."],
          ],
        },
        faqs: [
          {
            q: "Why can't I move a task to Done / Completed?",
            a: "Your project may have Workflow Guards enabled (Project Settings → Workflow). Check whether the task still has unfinished subtasks or an unresolved 'IS_BLOCKED_BY' link.",
          },
          {
            q: "Will closing Task Detail or refreshing the page reset my running Worklog Timer?",
            a: "No. Active timers are persisted in localStorage and displayed in a live Topbar mini pill so you can stop and log hours from any screen.",
          },
          {
            q: "What happens to existing tasks if an Admin deletes a custom status column?",
            a: "No tasks are lost. They remain visible in List View and Analytics ('Other (Legacy)'), and Task Detail displays a '(Legacy)' option in the status dropdown so you can move them to an active column.",
          },
          {
            q: "How do I spot overloaded teammates?",
            a: "Open Analytics → scroll to the 'Workload & Capacity' panel. Switch between Active Sprint and All Project, measure by Hours (default cap 40h) or Story Points (default cap 20 SP), and anyone above 100% is flagged as Overloaded.",
          },
        ],
      },
    ],
  },
};
