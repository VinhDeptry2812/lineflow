// Dịch vụ Outgoing Integrations cho Discord Webhook & Telegram Bot (có kiểm tra chống SSRF chặt chẽ & che bí mật)

export interface ProjectIntegrationsConfig {
  discord: {
    enabled: boolean;
    webhookUrl: string;
  };
  telegram: {
    enabled: boolean;
    botToken: string;
    chatId: string;
  };
  events: {
    taskCreated: boolean;
    taskStatusChanged: boolean;
    sprintCompleted: boolean;
  };
}

// Dữ liệu tóm tắt an toàn gửi xuống trình duyệt (TUYỆT ĐỐI không trả raw Webhook URL / Bot Token)
export interface ProjectIntegrationsSummary {
  discord: {
    enabled: boolean;
    configured: boolean;
    maskedUrl: string;
  };
  telegram: {
    enabled: boolean;
    configured: boolean;
    maskedToken: string;
    chatId: string;
  };
  events: {
    taskCreated: boolean;
    taskStatusChanged: boolean;
    sprintCompleted: boolean;
  };
}

export type IntegrationEventPayload =
  | {
      type: "taskCreated";
      projectName: string;
      actorName: string;
      taskCode: string;
      taskTitle: string;
      priority: string;
      status: string;
    }
  | {
      type: "taskStatusChanged";
      projectName: string;
      actorName: string;
      taskCode: string;
      taskTitle: string;
      fromStatus: string;
      toStatus: string;
    }
  | {
      type: "sprintCompleted";
      projectName: string;
      actorName: string;
      sprintName: string;
    };

export const DEFAULT_INTEGRATIONS_CONFIG: ProjectIntegrationsConfig = {
  discord: { enabled: false, webhookUrl: "" },
  telegram: { enabled: false, botToken: "", chatId: "" },
  events: {
    taskCreated: true,
    taskStatusChanged: true,
    sprintCompleted: true,
  },
};

// Whitelist domain nghiêm ngặt chống SSRF cho Discord Webhook
const DISCORD_WEBHOOK_REGEX =
  /^https:\/\/(?:discord\.com|discordapp\.com)\/api\/webhooks\/\d{15,25}\/[A-Za-z0-9_-]{30,120}$/;

// Định dạng chuẩn Telegram Bot Token (<digits>:<35+ chars>) và Chat ID (số âm/dương hoặc @channel)
const TELEGRAM_BOT_TOKEN_REGEX = /^\d{6,15}:[A-Za-z0-9_-]{25,80}$/;
const TELEGRAM_CHAT_ID_REGEX = /^(?:-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/;

export function validateDiscordWebhookUrl(url: string): {
  valid: boolean;
  error?: string;
} {
  const trimmed = url.trim();
  if (!trimmed) return { valid: true };
  if (!DISCORD_WEBHOOK_REGEX.test(trimmed)) {
    return {
      valid: false,
      error:
        "Discord Webhook URL không hợp lệ (chỉ chấp nhận https://discord.com/api/webhooks/<id>/<token>).",
    };
  }
  return { valid: true };
}

export function validateTelegramConfig(
  botToken: string,
  chatId: string
): { valid: boolean; error?: string } {
  const token = botToken.trim();
  const chat = chatId.trim();
  if (!token && !chat) return { valid: true };
  if (token && !TELEGRAM_BOT_TOKEN_REGEX.test(token)) {
    return {
      valid: false,
      error: "Telegram Bot Token không đúng định dạng (ví dụ: 123456789:AAH...).",
    };
  }
  if (chat && !TELEGRAM_CHAT_ID_REGEX.test(chat)) {
    return {
      valid: false,
      error:
        "Telegram Chat ID không hợp lệ (chỉ chấp nhận số ID nhóm/kênh hoặc @username).",
    };
  }
  return { valid: true };
}

// Đọc và chuẩn hóa cấu hình từ cột Json của Prisma
export function parseIntegrationsConfig(
  raw: unknown
): ProjectIntegrationsConfig {
  if (!raw || typeof raw !== "object") {
    return {
      discord: { ...DEFAULT_INTEGRATIONS_CONFIG.discord },
      telegram: { ...DEFAULT_INTEGRATIONS_CONFIG.telegram },
      events: { ...DEFAULT_INTEGRATIONS_CONFIG.events },
    };
  }

  const obj = raw as Record<string, unknown>;
  const rawDiscord = (obj.discord as Record<string, unknown> | undefined) ?? {};
  const rawTelegram =
    (obj.telegram as Record<string, unknown> | undefined) ?? {};
  const rawEvents = (obj.events as Record<string, unknown> | undefined) ?? {};

  return {
    discord: {
      enabled: Boolean(rawDiscord.enabled),
      webhookUrl:
        typeof rawDiscord.webhookUrl === "string"
          ? rawDiscord.webhookUrl.trim()
          : "",
    },
    telegram: {
      enabled: Boolean(rawTelegram.enabled),
      botToken:
        typeof rawTelegram.botToken === "string"
          ? rawTelegram.botToken.trim()
          : "",
      chatId:
        typeof rawTelegram.chatId === "string" ? rawTelegram.chatId.trim() : "",
    },
    events: {
      taskCreated:
        typeof rawEvents.taskCreated === "boolean"
          ? rawEvents.taskCreated
          : true,
      taskStatusChanged:
        typeof rawEvents.taskStatusChanged === "boolean"
          ? rawEvents.taskStatusChanged
          : true,
      sprintCompleted:
        typeof rawEvents.sprintCompleted === "boolean"
          ? rawEvents.sprintCompleted
          : true,
    },
  };
}

function maskSecretTail(value: string, tailLen = 4): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length <= tailLen) return "••••";
  return `••••••••${trimmed.slice(-tailLen)}`;
}

// Che toàn bộ thông tin bí mật trước khi trả xuống trình duyệt
export function maskIntegrationsConfig(
  raw: unknown
): ProjectIntegrationsSummary {
  const cfg = parseIntegrationsConfig(raw);
  return {
    discord: {
      enabled: cfg.discord.enabled,
      configured: Boolean(cfg.discord.webhookUrl),
      maskedUrl: cfg.discord.webhookUrl
        ? `https://discord.com/api/webhooks/${maskSecretTail(cfg.discord.webhookUrl, 6)}`
        : "",
    },
    telegram: {
      enabled: cfg.telegram.enabled,
      configured: Boolean(cfg.telegram.botToken && cfg.telegram.chatId),
      maskedToken: maskSecretTail(cfg.telegram.botToken, 4),
      chatId: cfg.telegram.chatId,
    },
    events: { ...cfg.events },
  };
}

// Hợp nhất cấu hình mới với bí mật cũ (nếu người dùng để trống trường bí mật thì giữ nguyên giá trị đã lưu)
export function mergeIntegrationsConfig(
  existingRaw: unknown,
  incoming: {
    discord?: { enabled?: boolean; webhookUrl?: string; clearSecret?: boolean };
    telegram?: {
      enabled?: boolean;
      botToken?: string;
      chatId?: string;
      clearSecret?: boolean;
    };
    events?: {
      taskCreated?: boolean;
      taskStatusChanged?: boolean;
      sprintCompleted?: boolean;
    };
  }
): { ok: true; config: ProjectIntegrationsConfig } | { ok: false; error: string } {
  const prev = parseIntegrationsConfig(existingRaw);

  const nextWebhookUrl = incoming.discord?.clearSecret
    ? ""
    : incoming.discord?.webhookUrl !== undefined &&
      incoming.discord.webhookUrl.trim() !== ""
    ? incoming.discord.webhookUrl.trim()
    : prev.discord.webhookUrl;

  const nextBotToken = incoming.telegram?.clearSecret
    ? ""
    : incoming.telegram?.botToken !== undefined &&
      incoming.telegram.botToken.trim() !== ""
    ? incoming.telegram.botToken.trim()
    : prev.telegram.botToken;

  const nextChatId = incoming.telegram?.clearSecret
    ? ""
    : incoming.telegram?.chatId !== undefined
    ? incoming.telegram.chatId.trim()
    : prev.telegram.chatId;

  const discordCheck = validateDiscordWebhookUrl(nextWebhookUrl);
  if (!discordCheck.valid) {
    return { ok: false, error: discordCheck.error! };
  }

  const telegramCheck = validateTelegramConfig(nextBotToken, nextChatId);
  if (!telegramCheck.valid) {
    return { ok: false, error: telegramCheck.error! };
  }

  const nextDiscordEnabled =
    incoming.discord?.enabled ?? prev.discord.enabled;
  const nextTelegramEnabled =
    incoming.telegram?.enabled ?? prev.telegram.enabled;

  if (nextDiscordEnabled && !nextWebhookUrl) {
    return {
      ok: false,
      error: "Vui lòng nhập Discord Webhook URL trước khi bật tích hợp Discord.",
    };
  }

  if (nextTelegramEnabled && (!nextBotToken || !nextChatId)) {
    return {
      ok: false,
      error:
        "Vui lòng nhập đủ Telegram Bot Token và Chat ID trước khi bật tích hợp Telegram.",
    };
  }

  return {
    ok: true,
    config: {
      discord: {
        enabled: nextDiscordEnabled,
        webhookUrl: nextWebhookUrl,
      },
      telegram: {
        enabled: nextTelegramEnabled,
        botToken: nextBotToken,
        chatId: nextChatId,
      },
      events: {
        taskCreated: incoming.events?.taskCreated ?? prev.events.taskCreated,
        taskStatusChanged:
          incoming.events?.taskStatusChanged ?? prev.events.taskStatusChanged,
        sprintCompleted:
          incoming.events?.sprintCompleted ?? prev.events.sprintCompleted,
      },
    },
  };
}

// Tạo nội dung thông báo gọn đẹp cho Discord Embed & Telegram
export function formatIntegrationMessages(event: IntegrationEventPayload): {
  title: string;
  description: string;
  colorHex: number;
  telegramText: string;
} {
  if (event.type === "taskCreated") {
    const title = `[${event.projectName}] Công việc mới: ${event.taskCode}`;
    const description = `**${event.taskTitle}**\n• Người tạo: ${event.actorName}\n• Ưu tiên: \`${event.priority}\` · Trạng thái: \`${event.status}\``;
    return {
      title,
      description,
      colorHex: 0x4f46e5,
      telegramText: `📌 ${title}\n${event.taskTitle}\nNgười tạo: ${event.actorName} | Ưu tiên: ${event.priority} | Trạng thái: ${event.status}`,
    };
  }

  if (event.type === "taskStatusChanged") {
    const title = `[${event.projectName}] Cập nhật trạng thái: ${event.taskCode}`;
    const description = `**${event.taskTitle}**\n• ${event.actorName} chuyển \`${event.fromStatus}\` → \`${event.toStatus}\``;
    return {
      title,
      description,
      colorHex: 0x10b981,
      telegramText: `🔄 ${title}\n${event.taskTitle}\n${event.actorName}: ${event.fromStatus} → ${event.toStatus}`,
    };
  }

  const title = `[${event.projectName}] Hoàn thành Sprint: ${event.sprintName}`;
  const description = `${event.actorName} đã đóng **${event.sprintName}**.`;
  return {
    title,
    description,
    colorHex: 0x6366f1,
    telegramText: `🏁 ${title}\n${event.actorName} đã đóng ${event.sprintName}.`,
  };
}

async function postDiscordWebhook(
  webhookUrl: string,
  title: string,
  description: string,
  colorHex: number
): Promise<{ ok: boolean; error?: string }> {
  const check = validateDiscordWebhookUrl(webhookUrl);
  if (!check.valid) return { ok: false, error: check.error };

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "Lineflow",
      embeds: [
        {
          title,
          description,
          color: colorHex,
          timestamp: new Date().toISOString(),
        },
      ],
    }),
    signal: AbortSignal.timeout(4000),
  });

  if (!res.ok) {
    return { ok: false, error: `Discord phản hồi HTTP ${res.status}` };
  }
  return { ok: true };
}

async function postTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  const check = validateTelegramConfig(botToken, chatId);
  if (!check.valid) return { ok: false, error: check.error };

  // Chỉ gọi cố định domain chính thức api.telegram.org (chống SSRF)
  const endpoint = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(4000),
  });

  if (!res.ok) {
    return { ok: false, error: `Telegram phản hồi HTTP ${res.status}` };
  }
  return { ok: true };
}

// Gửi thông báo bất đồng bộ (fire-and-forget an toàn, không bao giờ làm lỗi luồng API chính)
export async function dispatchProjectIntegrationEvent(
  rawConfig: unknown,
  event: IntegrationEventPayload
): Promise<void> {
  const cfg = parseIntegrationsConfig(rawConfig);
  if (!cfg.events[event.type]) return;

  const formatted = formatIntegrationMessages(event);
  const jobs: Promise<unknown>[] = [];

  if (cfg.discord.enabled && cfg.discord.webhookUrl) {
    jobs.push(
      postDiscordWebhook(
        cfg.discord.webhookUrl,
        formatted.title,
        formatted.description,
        formatted.colorHex
      ).catch(() => {})
    );
  }

  if (cfg.telegram.enabled && cfg.telegram.botToken && cfg.telegram.chatId) {
    jobs.push(
      postTelegramMessage(
        cfg.telegram.botToken,
        cfg.telegram.chatId,
        formatted.telegramText
      ).catch(() => {})
    );
  }

  if (jobs.length > 0) {
    await Promise.allSettled(jobs);
  }
}

// Gửi tin nhắn kiểm thử trực tiếp cho kênh Discord hoặc Telegram từ nút "Gửi thử"
export async function sendTestIntegrationMessage(params: {
  channel: "discord" | "telegram";
  rawConfig: unknown;
  projectName: string;
  actorName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cfg = parseIntegrationsConfig(params.rawConfig);
  const title = `[${params.projectName}] Kết nối Lineflow thành công`;
  const desc = `${params.actorName} vừa kiểm tra kết nối thông báo dự án từ Lineflow.`;

  try {
    if (params.channel === "discord") {
      if (!cfg.discord.webhookUrl) {
        return { ok: false, error: "Chưa cấu hình Discord Webhook URL" };
      }
      return await postDiscordWebhook(cfg.discord.webhookUrl, title, desc, 0x4f46e5);
    }

    if (!cfg.telegram.botToken || !cfg.telegram.chatId) {
      return { ok: false, error: "Chưa cấu hình đủ Telegram Bot Token và Chat ID" };
    }
    return await postTelegramMessage(
      cfg.telegram.botToken,
      cfg.telegram.chatId,
      `✅ ${title}\n${desc}`
    );
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `Không thể kết nối: ${error.message}`
          : "Không thể gửi tin nhắn thử",
    };
  }
}
