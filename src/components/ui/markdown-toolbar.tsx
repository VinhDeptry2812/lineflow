"use client";

import type { RefObject } from "react";
import {
  AtSign,
  Bold,
  CheckSquare,
  Code,
  Italic,
  Link as LinkIcon,
  Quote,
} from "lucide-react";

interface MarkdownToolbarProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  showMentionButton?: boolean;
  onTriggerMention?: () => void;
}

const TOOLBAR_ACTIONS = [
  { label: "In đậm", icon: Bold, prefix: "**", suffix: "**", placeholder: "in đậm" },
  { label: "In nghiêng", icon: Italic, prefix: "*", suffix: "*", placeholder: "in nghiêng" },
  { label: "Mã nguồn (Code)", icon: Code, prefix: "`", suffix: "`", placeholder: "code" },
  { label: "Danh sách kiểm tra", icon: CheckSquare, prefix: "\n- [ ] ", suffix: "", placeholder: "mục cần làm" },
  { label: "Trích dẫn", icon: Quote, prefix: "\n> ", suffix: "", placeholder: "trích dẫn" },
  { label: "Chèn liên kết", icon: LinkIcon, prefix: "[", suffix: "](https://)", placeholder: "tiêu đề liên kết" },
] as const;

// Thanh công cụ Markdown nhanh chèn cú pháp đúng vị trí con trỏ trong textarea
export function MarkdownToolbar({
  textareaRef,
  value,
  onChange,
  showMentionButton = false,
  onTriggerMention,
}: MarkdownToolbarProps) {
  function applyWrap(prefix: string, suffix = "", placeholder = "văn bản") {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${prefix}${placeholder}${suffix}`);
      return;
    }

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const nextValue =
      value.slice(0, start) + prefix + selected + suffix + value.slice(end);
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1 px-2 py-1 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-100/70 dark:bg-white/[0.03] rounded-t-xl">
      {TOOLBAR_ACTIONS.map(({ label, icon: Icon, prefix, suffix, placeholder }) => (
        <button
          key={label}
          type="button"
          title={label}
          aria-label={label}
          onClick={() => applyWrap(prefix, suffix, placeholder)}
          className="p-1.5 rounded-md text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      ))}
      {showMentionButton && onTriggerMention && (
        <button
          type="button"
          title="Nhắc tên thành viên (@mention)"
          aria-label="Nhắc tên thành viên"
          onClick={onTriggerMention}
          className="p-1.5 rounded-md text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100/70 dark:hover:bg-indigo-500/15 transition-colors cursor-pointer"
        >
          <AtSign className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
