import { expect, test } from "@playwright/test";

// Bộ kiểm thử E2E Smoke cho giao diện Lineflow: Thương hiệu mới, 2 Modal 2 cột, Task Full View & Deep-Link URL
test.describe("Lineflow — E2E Smoke Suite", () => {
  test("1. Trang đăng nhập hiển thị thương hiệu Lineflow (không còn badge AI) & nút Demo 1-chạm", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expect(page.getByText("Lineflow", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("LineFlow AI")).toHaveCount(0);
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Admin|Toàn quyền/i }).first()
    ).toBeVisible();

    await page.waitForTimeout(450);
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/lineflow-login.png`,
        fullPage: false,
      });
    }
  });

  test("2. Đăng nhập Demo Admin, kiểm tra Logo Lineflow, 2 Modal bố cục 2 cột (Settings & Profile) & chuyển góc nhìn", async ({
    page,
  }) => {
    await page.goto("/login");
    const adminBtn = page
      .getByRole("button", { name: /Admin|Toàn quyền/i })
      .first();
    await adminBtn.click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), {
      timeout: 15_000,
    });

    // Đợi Sidebar Workspace thật sự render và xác minh tên thương hiệu Lineflow
    const kanbanNav = page.locator('[data-view-id="kanban"]');
    const analyticsNav = page.locator('[data-view-id="analytics"]');
    await expect(kanbanNav).toBeVisible({ timeout: 15_000 });
    await expect(analyticsNav).toBeVisible();
    await expect(
      page
        .getByRole("complementary", { name: /Workspace|Không gian/i })
        .getByText("Lineflow", { exact: true })
    ).toBeVisible();

    await page.waitForTimeout(450);
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/kanban-v2.png`,
        fullPage: false,
      });
    }

    // Mở Project Settings Modal 2 cột và chuyển qua lại các mục Sidebar trái
    await page.getByRole("button", { name: /Settings|Cài đặt/i }).first().click();
    await expect(page.locator('[data-settings-tab="general"]')).toBeVisible();
    await expect(page.locator('[data-settings-tab="integrations"]')).toBeVisible();
    await expect(page.getByRole("switch").first()).toBeVisible();
    await page.waitForTimeout(350);
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/settings-2col.png`,
        fullPage: false,
      });
    }

    await page.locator('[data-settings-tab="integrations"]').click();
    await expect(page.getByText("Discord Webhook")).toBeVisible();
    await expect(page.getByText("Telegram Bot")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-settings-tab="general"]')).toBeHidden({
      timeout: 3000,
    });

    // Mở Personal Profile Modal 2 cột từ chân Sidebar và chuyển sang mục Tùy chọn & Thông báo
    await page
      .getByRole("complementary", { name: /Workspace|Không gian/i })
      .getByRole("button", { name: /admin@lineflow\.dev/i })
      .click();
    await expect(page.locator('[data-profile-tab="work"]')).toBeVisible();
    await expect(page.locator('[data-profile-tab="prefs"]')).toBeVisible();
    await page.waitForTimeout(350);
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/profile-2col.png`,
        fullPage: false,
      });
    }

    await page.locator('[data-profile-tab="prefs"]').click();
    await expect(page.getByRole("switch").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-profile-tab="work"]')).toBeHidden({
      timeout: 3000,
    });

    // Chuyển sang góc nhìn Thống kê & AI và xác nhận KPI cards xuất hiện
    await analyticsNav.click();
    await expect(page.locator(".analytics-kpi-card").first()).toBeVisible();
  });

  test("3. Task Detail: Mở Center Modal -> đồng bộ ?task= -> Expand Full View GSAP Flip -> Deep-Link tự mở Full View", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Admin|Toàn quyền/i }).first().click();
    await page.waitForURL((url) => !url.pathname.includes("/login"), {
      timeout: 15_000,
    });
    await expect(page.locator('[data-view-id="kanban"]')).toBeVisible({
      timeout: 15_000,
    });

    // Click vào thẻ task đầu tiên trên Kanban (chứa mã dạng LF-...)
    const firstTaskCode = page.locator("main span.font-mono").filter({ hasText: /^[A-Z0-9]+-\d+$/ }).first();
    await expect(firstTaskCode).toBeVisible({ timeout: 10_000 });
    const codeText = (await firstTaskCode.textContent())?.trim() ?? "";
    expect(codeText).toMatch(/^[A-Z0-9]+-\d+$/);

    await firstTaskCode.click();

    // 1. Mặc định mở ở chế độ Center Modal và URL đồng bộ ?task=CODE
    const taskDialog = page.locator('[data-task-view-mode]');
    await expect(taskDialog).toBeVisible();
    await expect(taskDialog).toHaveAttribute("data-task-view-mode", "modal");
    await expect(page).toHaveURL(new RegExp(`[?&]task=${codeText}`));

    // 2. Bấm nút Expand để bung mượt lên Full View phủ vùng bên phải Sidebar
    await taskDialog
      .getByRole("button", { name: /Expand to full view|Mở toàn màn hình/i })
      .click();
    await expect(taskDialog).toHaveAttribute("data-task-view-mode", "full");
    await page.waitForTimeout(400);
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/task-fullview.png`,
        fullPage: false,
      });
    }

    // 3. Kiểm tra nút Copy Link tồn tại và bấm đóng bằng Esc sẽ xóa ?task khỏi URL
    await expect(
      taskDialog.getByRole("button", { name: /Copy task link|Sao chép liên kết/i })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(taskDialog).toBeHidden({ timeout: 3000 });
    expect(page.url()).not.toContain(`task=${codeText}`);

    // 4. Mở trực tiếp đường dẫn Deep-Link /?task=CODE -> tự động bật thẳng chế độ Full View
    await page.goto(`/?task=${encodeURIComponent(codeText)}`);
    const deepLinkedDialog = page.locator('[data-task-view-mode="full"]');
    await expect(deepLinkedDialog).toBeVisible({ timeout: 15_000 });
    await expect(deepLinkedDialog.getByText(codeText, { exact: true }).first()).toBeVisible();
  });

  test("4. Mở AI Copilot Drawer và đóng mượt mà (2-way GSAP)", async ({
    page,
  }) => {
    await page.goto("/login");
    const adminBtn = page
      .getByRole("button", { name: /Admin|Toàn quyền/i })
      .first();
    await adminBtn.click();
    await page.waitForURL((url) => !url.pathname.includes("/login"), {
      timeout: 15_000,
    });

    await page.getByRole("button", { name: /Open AI Copilot/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Đóng Drawer và xác nhận biến mất sau exit animation GSAP
    await dialog.getByRole("button", { name: /Close|Đóng/i }).click();
    await expect(dialog).toBeHidden({ timeout: 3000 });
  });

  test("5. Trang Hướng dẫn công khai (/guide) hiển thị Lineflow không cần đăng nhập", async ({
    page,
  }) => {
    await page.goto("/guide");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.getByText("LineFlow AI")).toHaveCount(0);
  });
});
