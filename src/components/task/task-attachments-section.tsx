"use client";

import { useRef } from "react";
import { ExternalLink, FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { AttachmentItem } from "@/types/app";

interface TaskAttachmentsSectionProps {
  attachments: AttachmentItem[];
  currentUserId: string;
  isAdmin: boolean;
  canEdit: boolean;
  uploading: boolean;
  onUploadFile: (file: File) => Promise<void>;
  onDeleteAttachment: (attachmentId: string) => Promise<void>;
}

// Khu vực quản lý tệp đính kèm (hỗ trợ Cloudinary & Local Fallback)
export function TaskAttachmentsSection({
  attachments,
  currentUserId,
  isAdmin,
  canEdit,
  uploading,
  onUploadFile,
  onDeleteAttachment,
}: TaskAttachmentsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
          Tệp đính kèm ({attachments.length})
        </h4>
        {canEdit && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip"
              onChange={handleFileChange}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-300 hover:bg-teal-500/25 text-xs cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {uploading ? "Đang tải..." : "Tải tệp lên"}
            </button>
          </>
        )}
      </div>

      {attachments.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {attachments.map((att) => {
            const isImg = att.fileType.startsWith("image/");
            return (
              <div
                key={att.id}
                className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-900/70 border border-zinc-800"
              >
                {isImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={att.fileUrl}
                    alt={att.fileName}
                    className="w-11 h-11 rounded-lg object-cover shrink-0 border border-zinc-700"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-zinc-800 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-teal-400" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <a
                    href={att.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-zinc-200 hover:text-teal-300 truncate flex items-center gap-1"
                  >
                    <span className="truncate">{att.fileName}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                  <div className="text-[10px] text-zinc-500">
                    {Math.max(1, Math.round(att.fileSize / 1024))} KB
                  </div>
                </div>
                {canEdit && (att.uploader?.id === currentUserId || isAdmin) && (
                  <button
                    type="button"
                    aria-label={`Xóa tệp ${att.fileName}`}
                    onClick={() => onDeleteAttachment(att.id)}
                    className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
