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

export interface UploadResult {
  fileUrl: string;
  publicId: string | null;
  storageMode: "cloudinary" | "local";
}

// Kiểm tra xem môi trường đã cấu hình đầy đủ Cloudinary chưa
export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

// Tải tệp lên Cloudinary qua Signed Upload API, hoặc fallback lưu cục bộ nếu chưa cấu hình key
export async function uploadAttachmentFile(
  file: File,
  taskId: string
): Promise<UploadResult> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (isCloudinaryConfigured()) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
    const apiKey = process.env.CLOUDINARY_API_KEY!;
    const apiSecret = process.env.CLOUDINARY_API_SECRET!;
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
  if (publicId && isCloudinaryConfigured()) {
    try {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
      const apiKey = process.env.CLOUDINARY_API_KEY!;
      const apiSecret = process.env.CLOUDINARY_API_SECRET!;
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
