"use client";

import { useMemo, useState } from "react";
import { Check, MessageSquare, Pencil, Send, Trash2, X } from "lucide-react";
import { CommentItem, WorkspaceMemberItem } from "@/types/app";
import { formatDateShort } from "@/lib/utils";
import { formatMentionText } from "@/lib/mentions";
import { MarkdownText } from "@/components/ui/markdown-text";

interface TaskCommentsSectionProps {
  comments: CommentItem[];
  members: WorkspaceMemberItem[];
  currentUserId: string;
  isAdmin: boolean;
  canEdit: boolean;
  onAddComment: (content: string) => Promise<boolean>;
  onEditComment: (commentId: string, content: string) => Promise<boolean>;
  onDeleteComment: (commentId: string) => Promise<void>;
}

// Khu vực bình luận hỗ trợ gợi ý @mention thành viên trong Workspace
export function TaskCommentsSection({
  comments,
  members,
  currentUserId,
  isAdmin,
  canEdit,
  onAddComment,
  onEditComment,
  onDeleteComment,
}: TaskCommentsSectionProps) {
  const [newComment, setNewComment] = useState("");
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return members.filter((m) => m.user.name.toLowerCase().includes(q));
  }, [members, mentionQuery]);

  function handleCommentInputChange(val: string) {
    setNewComment(val);
    const match = val.match(/@([^\s@[\]()]*)$/);
    setMentionQuery(match ? match[1] : null);
  }

  function handleSelectMention(member: WorkspaceMemberItem) {
    const replaced = newComment.replace(
      /@([^\s@[\]()]*)$/,
      `@[${member.user.name}](${member.user.id}) `
    );
    setNewComment(replaced);
    setMentionQuery(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim()) return;
    const ok = await onAddComment(newComment.trim());
    if (ok) {
      setNewComment("");
      setMentionQuery(null);
    }
  }

  async function handleSaveEdit(commentId: string) {
    if (!editingCommentText.trim()) return;
    const ok = await onEditComment(commentId, editingCommentText.trim());
    if (ok) setEditingCommentId(null);
  }

  return (
    <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
        Thảo luận ({comments.length})
      </h4>

      <div className="space-y-2.5">
        {comments.map((c) => {
          const isAuthor = c.author.id === currentUserId;
          const isEditing = editingCommentId === c.id;
          return (
            <div
              key={c.id}
              className="rounded-xl bg-slate-50 dark:bg-[#18181b]/80 border border-slate-200/80 dark:border-white/[0.08] p-3 text-sm space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                <span className="font-medium text-slate-800 dark:text-zinc-100">
                  {c.author.name}
                </span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums">{formatDateShort(c.createdAt)}</span>
                  {isAuthor && !isEditing && (
                    <button
                      type="button"
                      aria-label="Sửa bình luận"
                      onClick={() => {
                        setEditingCommentId(c.id);
                        setEditingCommentText(c.content);
                      }}
                      className="text-slate-400 dark:text-zinc-500 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                  {(isAuthor || isAdmin) && (
                    <button
                      type="button"
                      aria-label="Xóa bình luận"
                      onClick={() => onDeleteComment(c.id)}
                      className="text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="flex gap-1.5 pt-1">
                  <input
                    value={editingCommentText}
                    onChange={(e) => setEditingCommentText(e.target.value)}
                    className="flex-1 text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f0f12] text-slate-900 dark:text-zinc-100 border border-slate-300 dark:border-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                  <button
                    type="button"
                    aria-label="Lưu bình luận"
                    onClick={() => handleSaveEdit(c.id)}
                    className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Hủy sửa bình luận"
                    onClick={() => setEditingCommentId(null)}
                    className="p-1.5 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-zinc-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="text-slate-700 dark:text-zinc-300 text-xs leading-relaxed">
                  <MarkdownText content={formatMentionText(c.content)} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {canEdit && (
        <div className="relative">
          {mentionCandidates.length > 0 && (
            <div className="absolute bottom-full left-0 mb-1.5 w-64 rounded-xl border border-slate-200 dark:border-indigo-500/30 bg-white dark:bg-[#111114] shadow-xl p-1 z-20">
              <div className="px-2 py-1 text-[10px] text-slate-500 dark:text-zinc-400 uppercase">
                Nhắc đến thành viên
              </div>
              {mentionCandidates.map((m) => (
                <button
                  key={m.user.id}
                  type="button"
                  onClick={() => handleSelectMention(m)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-800 dark:text-zinc-200 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 flex items-center justify-between cursor-pointer"
                >
                  <span>{m.user.name}</span>
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                    {m.role}
                  </span>
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              value={newComment}
              onChange={(e) => handleCommentInputChange(e.target.value)}
              placeholder="Viết bình luận… (gõ @ để nhắc tên đồng đội)"
              className="flex-1 text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#18181b] text-slate-900 dark:text-zinc-100 border border-slate-200 dark:border-white/10 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" /> Gửi
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
