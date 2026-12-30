import { describe, expect, it, vi } from "vitest";
import {
  dispatchProjectIntegrationEvent,
  maskIntegrationsConfig,
  mergeIntegrationsConfig,
  validateDiscordWebhookUrl,
  validateTelegramConfig,
} from "../integrations";

describe("Kiểm thử tích hợp Discord Webhook & Telegram Bot (Chống SSRF & Che bí mật)", () => {
  const validDiscordUrl =
    "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz1234567890ABCD";
  const validTelegramToken = "123456789:AAH_abcdefghijklmnopqrstuvwxyz12345";

  it("chấp nhận Discord Webhook URL hợp lệ và chặn URL nội bộ / SSRF", () => {
    expect(validateDiscordWebhookUrl(validDiscordUrl).valid).toBe(true);
    expect(validateDiscordWebhookUrl("http://127.0.0.1:8080/hook").valid).toBe(false);
    expect(validateDiscordWebhookUrl("http://169.254.169.254/latest/meta-data").valid).toBe(false);
    expect(validateDiscordWebhookUrl("https://evil.com/api/webhooks/123/abc").valid).toBe(false);
  });

  it("xác thực đúng định dạng Telegram Bot Token và Chat ID", () => {
    expect(validateTelegramConfig(validTelegramToken, "-1001234567890").valid).toBe(true);
    expect(validateTelegramConfig(validTelegramToken, "@lineflow_channel").valid).toBe(true);
    expect(validateTelegramConfig("invalid-token", "-1001234567890").valid).toBe(false);
    expect(validateTelegramConfig(validTelegramToken, "bad chat id!").valid).toBe(false);
  });

  it("che kín hoàn toàn Webhook URL & Bot Token khi trả về Frontend", () => {
    const masked = maskIntegrationsConfig({
      discord: { enabled: true, webhookUrl: validDiscordUrl },
      telegram: { enabled: true, botToken: validTelegramToken, chatId: "-100999999" },
      events: { taskCreated: true, taskStatusChanged: false, sprintCompleted: true },
    });

    expect(masked.discord.configured).toBe(true);
    expect(masked.discord.maskedUrl).not.toContain("123456789012345678");
    expect(masked.discord.maskedUrl).toContain("90ABCD");
    expect(masked.telegram.configured).toBe(true);
    expect(masked.telegram.maskedToken).not.toContain("123456789:");
    expect(masked.telegram.maskedToken).toContain("2345");
    expect(masked.telegram.chatId).toBe("-100999999");
  });

  it("giữ nguyên bí mật cũ khi cập nhật cờ sự kiện mà không nhập lại token/URL", () => {
    const existing = {
      discord: { enabled: true, webhookUrl: validDiscordUrl },
      telegram: { enabled: true, botToken: validTelegramToken, chatId: "-100999999" },
      events: { taskCreated: true, taskStatusChanged: true, sprintCompleted: true },
    };

    const merged = mergeIntegrationsConfig(existing, {
      discord: { enabled: true, webhookUrl: "" },
      telegram: { enabled: true, botToken: "", chatId: "-100999999" },
      events: { taskStatusChanged: false },
    });

    expect(merged.ok).toBe(true);
    if (merged.ok) {
      expect(merged.config.discord.webhookUrl).toBe(validDiscordUrl);
      expect(merged.config.telegram.botToken).toBe(validTelegramToken);
      expect(merged.config.events.taskStatusChanged).toBe(false);
    }
  });

  it("gửi song song Discord và Telegram khi sự kiện được bật", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    await dispatchProjectIntegrationEvent(
      {
        discord: { enabled: true, webhookUrl: validDiscordUrl },
        telegram: { enabled: true, botToken: validTelegramToken, chatId: "-100999999" },
        events: { taskCreated: true, taskStatusChanged: true, sprintCompleted: true },
      },
      {
        type: "taskCreated",
        projectName: "LineFlow Core",
        actorName: "Minh",
        taskCode: "LF-42",
        taskTitle: "Triển khai tích hợp Telegram",
        priority: "HIGH",
        status: "TODO",
      }
    );

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[0][0])).toContain("discord.com/api/webhooks/");
    expect(String(fetchSpy.mock.calls[1][0])).toContain("api.telegram.org/bot");
    fetchSpy.mockRestore();
  });
});
