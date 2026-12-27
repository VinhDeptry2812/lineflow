import crypto from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";

// Danh sách loại MIME cho phép tải lên (ảnh và tài liệu phổ biến)
export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/zip",
  "application/x-zip-compressed",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // Giới hạn 5MB mỗi tệp

export const ALLOWED_AVATAR_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // Giới hạn 2MB cho ảnh đại diện

// Tải ảnh đại diện người dùng lên Cloudinary (hoặc fallback Data URL / local an toàn)
export async function uploadAvatarImage(
  file: File,
  userId: string
): Promise<UploadResult> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const config = getCloudinaryConfig();

  if (config) {
    const { cloudName, apiKey, apiSecret } = config;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `lineflow/avatars/${userId}`;

    // Tạo chữ ký SHA-1 theo chuẩn Cloudinary
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(paramsToSign)
      .digest("hex");

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([buffer], { type: file.type || "image/png" }),
      file.name
    );
    formData.append("api_key", apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", folder);
    formData.append("signature", signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      { method: "POST", body: formData }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Lỗi tải ảnh đại diện lên Cloudinary: ${errText}`);
    }

    const data = (await res.json()) as {
      secure_url: string;
      public_id: string;
    };

    return {
      fileUrl: data.secure_url,
      publicId: data.public_id,
      storageMode: "cloudinary",
    };
  }

  // Fallback an toàn trên Vercel (filesystem chỉ đọc): mã hóa Data URL cho ảnh <= 1MB
  if (process.env.VERCEL) {
    if (buffer.byteLength > MAX_VERCEL_FALLBACK_BYTES) {
      throw new Error(
        "Chưa cấu hình Cloudinary. Chế độ dự phòng chỉ hỗ trợ ảnh đại diện tối đa 1MB."
      );
    }
    const mime = file.type || "image/png";
    return {
      fileUrl: `data:${mime};base64,${buffer.toString("base64")}`,
      publicId: null,
      storageMode: "data-url",
    };
  }

  // Fallback cục bộ khi chạy dev chưa có Cloudinary
  const safeBaseName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBaseName}`;
  const relativeDir = path.join("uploads", "avatars", userId);
  const absoluteDir = path.join(process.cwd(), "public", relativeDir);
  await mkdir(absoluteDir, { recursive: true });
  await writeFile(path.join(absoluteDir, uniqueName), buffer);

  return {
    fileUrl: `/${relativeDir.replace(/\\/g, "/")}/${uniqueName}`,
    publicId: null,
    storageMode: "local",
  };
}

export interface UploadResult {
  fileUrl: string;
  publicId: string | null;
  storageMode: "cloudinary" | "local" | "data-url";
}

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

// Giới hạn tối đa cho chế độ fallback Data URL trên môi trường serverless (1MB)
const MAX_VERCEL_FALLBACK_BYTES = 1 * 1024 * 1024;

// Phân tích chuỗi CLOUDINARY_URL dạng cloudinary://<api_key>:<api_secret>@<cloud_name>
export function parseCloudinaryUrl(url?: string | null): CloudinaryConfig | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith("cloudinary://")) return null;

  try {
    const parsed = new URL(trimmed);
    const cloudName = decodeURIComponent(parsed.hostname || "").trim();
    const apiKey = decodeURIComponent(parsed.username || "").trim();
    const apiSecret = decodeURIComponent(parsed.password || "").trim();
    if (!cloudName || !apiKey || !apiSecret) return null;
    return { cloudName, apiKey, apiSecret };
  } catch {
    return null;
  }
}

// Lấy cấu hình Cloudinary: ưu tiên 3 biến rời, fallback sang CLOUDINARY_URL
export function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }

  return parseCloudinaryUrl(process.env.CLOUDINARY_URL);
}

// Kiểm tra xem môi trường đã cấu hình đầy đủ Cloudinary chưa
export function isCloudinaryConfigured(): boolean {
  return getCloudinaryConfig() !== null;
}

// Tải tệp lên Cloudinary qua Signed Upload API, hoặc fallback an toàn nếu chưa cấu hình key
export async function uploadAttachmentFile(
  file: File,
  taskId: string
): Promise<UploadResult> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const config = getCloudinaryConfig();

  if (config) {
    const { cloudName, apiKey, apiSecret } = config;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `lineflow/tasks/${taskId}`;

    // Tạo chữ ký SHA-1 theo chuẩn Cloudinary
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(paramsToSign)
      .digest("hex");

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([buffer], { type: file.type || "application/octet-stream" }),
      file.name
    );
    formData.append("api_key", apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", folder);
    formData.append("signature", signature);

    const resourceType = file.type.startsWith("image/") ? "image" : "raw";
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
      { method: "POST", body: formData }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Lỗi tải lên Cloudinary: ${errText}`);
    }

    const data = (await res.json()) as {
      secure_url: string;
      public_id: string;
    };

    return {
      fileUrl: data.secure_url,
      publicId: data.public_id,
      storageMode: "cloudinary",
    };
  }

  // Fallback an toàn trên Vercel (filesystem chỉ đọc): mã hóa Data URL cho tệp nhỏ <= 1MB
  if (process.env.VERCEL) {
    if (buffer.byteLength > MAX_VERCEL_FALLBACK_BYTES) {
      throw new Error(
        "Chưa cấu hình Cloudinary trên máy chủ. Chế độ dự phòng chỉ hỗ trợ tệp tối đa 1MB."
      );
    }
    const mime = file.type || "application/octet-stream";
    return {
      fileUrl: `data:${mime};base64,${buffer.toString("base64")}`,
      publicId: null,
      storageMode: "data-url",
    };
  }

  // Chế độ fallback cục bộ an toàn khi chưa cấu hình Cloudinary trong .env
  const safeBaseName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBaseName}`;
  const relativeDir = path.join("uploads", "tasks", taskId);
  const absoluteDir = path.join(process.cwd(), "public", relativeDir);
  await mkdir(absoluteDir, { recursive: true });
  await writeFile(path.join(absoluteDir, uniqueName), buffer);

  return {
    fileUrl: `/${relativeDir.replace(/\\/g, "/")}/${uniqueName}`,
    publicId: null,
    storageMode: "local",
  };
}

// Xóa tệp đính kèm trên Cloudinary hoặc thư mục cục bộ
export async function deleteAttachmentAsset(
  fileUrl: string,
  publicId: string | null | undefined,
  fileType: string
): Promise<void> {
  const config = getCloudinaryConfig();
  if (publicId && config) {
    try {
      const { cloudName, apiKey, apiSecret } = config;
      const timestamp = Math.floor(Date.now() / 1000);
      const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto
        .createHash("sha1")
        .update(paramsToSign)
        .digest("hex");

      const formData = new FormData();
      formData.append("public_id", publicId);
      formData.append("api_key", apiKey);
      formData.append("timestamp", String(timestamp));
      formData.append("signature", signature);

      const resourceType = fileType.startsWith("image/") ? "image" : "raw";
      await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`,
        { method: "POST", body: formData }
      );
    } catch (error) {
      console.error("Không thể xóa asset trên Cloudinary:", error);
    }
    return;
  }

  // Xóa tệp cục bộ nếu đường dẫn bắt đầu bằng /uploads/
  if (fileUrl.startsWith("/uploads/")) {
    try {
      const targetPath = path.join(process.cwd(), "public", fileUrl);
      await unlink(targetPath);
    } catch {
      // Bỏ qua nếu tệp không còn tồn tại trên ổ đĩa
    }
  }
}
