"use client";

import { useRef } from "react";
import { ExternalLink, FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { AttachmentItem } from "@/types/app";
import { useI18n } from "@/components/providers/i18n-provider";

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
  const { t } = useI18n();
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
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
          <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
          {t.task.attachments.title} ({attachments.length})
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
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/25 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {uploading ? t.task.attachments.uploading : t.task.attachments.uploadBtn}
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
                className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-[#18181b]/80 border border-slate-200/80 dark:border-white/[0.08]"
              >
                {isImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={att.fileUrl}
                    alt={att.fileName}
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    className="w-11 h-11 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-white/10"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-slate-200/70 dark:bg-white/10 flex items-center justify-center shrink-0">
                    <FileText
                      className="w-5 h-5 text-indigo-600 dark:text-indigo-400"
                      aria-hidden="true"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <a
                    href={att.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-slate-800 dark:text-zinc-200 hover:text-indigo-600 dark:hover:text-indigo-300 truncate flex items-center gap-1"
                  >
                    <span className="truncate">{att.fileName}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-500">
                    {Math.max(1, Math.round(att.fileSize / 1024))} KB
                  </div>
                </div>
                {canEdit && (att.uploader?.id === currentUserId || isAdmin) && (
                  <button
                    type="button"
                    aria-label={`${t.task.attachments.remove} ${att.fileName}`}
                    onClick={() => onDeleteAttachment(att.id)}
                    className="p-1 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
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
