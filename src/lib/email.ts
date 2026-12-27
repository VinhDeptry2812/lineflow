// Dịch vụ gửi Email qua Resend REST API có chế độ fallback an toàn khi chưa cấu hình key

export interface SendEmailResult {
  sent: boolean;
  reason?: "MISSING_API_KEY" | "API_ERROR";
  id?: string;
}

// Kiểm tra đã cấu hình RESEND_API_KEY trong biến môi trường chưa
export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

// Lấy đường dẫn gốc ứng dụng để tạo link trong email
export function getAppBaseUrl(request?: Request): string {
  const envUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.AUTH_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");

  if (request) {
    try {
      const parsed = new URL(request.url);
      return parsed.origin;
    } catch {
      // Bỏ qua nếu URL không hợp lệ
    }
  }
  return "http://localhost:3000";
}

// Gửi email HTML thông qua Resend REST API
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.info(
      `[Email Fallback] Chưa cấu hình RESEND_API_KEY. Bỏ qua gửi email tới ${params.to} (${params.subject}).`
    );
    return { sent: false, reason: "MISSING_API_KEY" };
  }

  const from =
    process.env.EMAIL_FROM?.trim() || "LineFlow AI <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[Email Error] Resend API trả về lỗi:", res.status, errText);
      return { sent: false, reason: "API_ERROR" };
    }

    const data = (await res.json()) as { id?: string };
    return { sent: true, id: data.id };
  } catch (error) {
    console.error("[Email Error] Lỗi kết nối Resend:", error);
    return { sent: false, reason: "API_ERROR" };
  }
}

// Gửi email đặt lại mật khẩu có hiệu lực 30 phút
export async function sendPasswordResetEmail(params: {
  to: string;
  userName: string;
  resetUrl: string;
}): Promise<SendEmailResult> {
  const safeName = escapeHtml(params.userName);
  const safeUrl = escapeHtml(params.resetUrl);
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="margin: 0 0 12px; color: #4f46e5;">LineFlow AI — Đặt lại mật khẩu</h2>
      <p style="font-size: 14px; line-height: 1.6;">Xin chào <strong>${safeName}</strong>,</p>
      <p style="font-size: 14px; line-height: 1.6;">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Nhấn vào nút bên dưới để tạo mật khẩu mới (liên kết có hiệu lực trong <strong>30 phút</strong>):</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 20px; border-radius: 8px;">Đặt lại mật khẩu</a>
      </p>
      <p style="font-size: 12px; color: #64748b;">Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này. Mật khẩu hiện tại của bạn vẫn được giữ an toàn.</p>
    </div>
  `;
  return sendEmail({
    to: params.to,
    subject: "[LineFlow AI] Yêu cầu đặt lại mật khẩu",
    html,
  });
}

// Gửi email mời tham gia Workspace
export async function sendWorkspaceInviteEmail(params: {
  to: string;
  inviterName: string;
  workspaceName: string;
  roleLabel: string;
  inviteUrl: string;
}): Promise<SendEmailResult> {
  const safeInviter = escapeHtml(params.inviterName);
  const safeWorkspace = escapeHtml(params.workspaceName);
  const safeRole = escapeHtml(params.roleLabel);
  const safeUrl = escapeHtml(params.inviteUrl);
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="margin: 0 0 12px; color: #4f46e5;">Lời mời tham gia ${safeWorkspace}</h2>
      <p style="font-size: 14px; line-height: 1.6;"><strong>${safeInviter}</strong> đã mời bạn tham gia Workspace <strong>${safeWorkspace}</strong> trên LineFlow AI với vai trò <strong>${safeRole}</strong>.</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 20px; border-radius: 8px;">Chấp nhận lời mời</a>
      </p>
      <p style="font-size: 12px; color: #64748b;">Liên kết mời có hiệu lực trong 7 ngày.</p>
    </div>
  `;
  return sendEmail({
    to: params.to,
    subject: `[LineFlow AI] Lời mời tham gia ${params.workspaceName}`,
    html,
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
