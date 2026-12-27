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
import { useI18n } from "@/components/providers/i18n-provider";

interface MarkdownToolbarProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  showMentionButton?: boolean;
  onTriggerMention?: () => void;
}

// Thanh công cụ Markdown nhanh chèn cú pháp đúng vị trí con trỏ trong textarea
export function MarkdownToolbar({
  textareaRef,
  value,
  onChange,
  showMentionButton = false,
  onTriggerMention,
}: MarkdownToolbarProps) {
  const { t, locale } = useI18n();

  const actions = [
    { key: "bold", label: t.task.markdown.bold, icon: Bold, prefix: "**", suffix: "**", placeholder: locale === "vi" ? "in đậm" : "bold" },
    { key: "italic", label: t.task.markdown.italic, icon: Italic, prefix: "*", suffix: "*", placeholder: locale === "vi" ? "in nghiêng" : "italic" },
    { key: "code", label: t.task.markdown.code, icon: Code, prefix: "`", suffix: "`", placeholder: "code" },
    { key: "checklist", label: t.task.markdown.checklist, icon: CheckSquare, prefix: "\n- [ ] ", suffix: "", placeholder: locale === "vi" ? "mục cần làm" : "checklist item" },
    { key: "quote", label: locale === "vi" ? "Trích dẫn" : "Quote", icon: Quote, prefix: "\n> ", suffix: "", placeholder: locale === "vi" ? "trích dẫn" : "quote" },
    { key: "link", label: t.task.markdown.link, icon: LinkIcon, prefix: "[", suffix: "](https://)", placeholder: locale === "vi" ? "tiêu đề liên kết" : "link text" },
  ] as const;

  function applyWrap(prefix: string, suffix = "", placeholder = "text") {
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
      {actions.map(({ key, label, icon: Icon, prefix, suffix, placeholder }) => (
        <button
          key={key}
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
          title="@mention"
          aria-label="@mention"
          onClick={onTriggerMention}
          className="p-1.5 rounded-md text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100/70 dark:hover:bg-indigo-500/15 transition-colors cursor-pointer"
        >
          <AtSign className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
