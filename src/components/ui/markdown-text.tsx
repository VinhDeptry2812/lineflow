"use client";

import React from "react";

// Render nội dung văn bản hỗ trợ Markdown cơ bản (**đậm**, *nghiêng*, `code`, danh sách) an toàn
export function MarkdownText({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const lines = content.split(/\r?\n/);

  function renderInline(text: string): React.ReactNode[] {
    const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return tokens.map((token, idx) => {
      if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-zinc-900 dark:text-zinc-100">
            {token.slice(2, -2)}
          </strong>
        );
      }
      if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
        return (
          <code
            key={idx}
            className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-700 dark:text-indigo-300"
          >
            {token.slice(1, -1)}
          </code>
        );
      }
      if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
        return (
          <em key={idx} className="italic">
            {token.slice(1, -1)}
          </em>
        );
      }
      return token;
    });
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={index} className="h-1" />;
        }
        if (/^[-*•]\s+/.test(line)) {
          const itemText = line.replace(/^[-*•]\s+/, "");
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span aria-hidden="true" className="text-indigo-400 mt-0.5">
                •
              </span>
              <span className="flex-1">{renderInline(itemText)}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs text-indigo-400 mt-0.5 tabular-nums">
                {match?.[1]}
              </span>
              <span className="flex-1">{renderInline(match?.[2] ?? line)}</span>
            </div>
          );
        }
        return <p key={index}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
