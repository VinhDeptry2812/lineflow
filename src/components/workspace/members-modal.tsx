"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Link2,
  LogOut,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { RoleType, WorkspaceInvitationItem, WorkspaceMemberItem } from "@/types/app";
import { useToast } from "@/components/ui/toast";

interface MembersModalProps {
  open: boolean;
  workspaceId: string;
  workspaceName: string;
  currentUserId: string;
  isAdmin: boolean;
  members: WorkspaceMemberItem[];
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

// Modal quản lý thành viên và phân quyền RBAC trong Workspace
export function MembersModal(props: MembersModalProps) {
  if (!props.open) return null;
  return <MembersModalContent key={props.workspaceId} {...props} />;
}

// Nội dung quản lý thành viên và link mời
function MembersModalContent({
  workspaceId,
  workspaceName,
  currentUserId,
  isAdmin,
  members,
  onClose,
  onUpdated,
}: MembersModalProps) {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<RoleType>("MEMBER");
  const [submitting, setSubmitting] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<WorkspaceInvitationItem[]>([]);
  const [linkRole, setLinkRole] = useState<RoleType>("MEMBER");
  const [creatingLink, setCreatingLink] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitialInvitations() {
      if (!isAdmin || !workspaceId) return;
      try {
        const res = await fetch(
          `/api/workspaces/invitations?workspaceId=${encodeURIComponent(workspaceId)}`
        );
        const data = await res.json();
        if (!cancelled && data.invitations) setInvitations(data.invitations);
      } catch {
        // Bỏ qua lỗi mạng tạm thời
      }
    }

    void fetchInitialInvitations();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isAdmin, workspaceId, onClose]);

  async function handleCreateInviteLink() {
    setCreatingLink(true);
    try {
      const res = await fetch("/api/workspaces/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, role: linkRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể tạo link mời", "error");
        return;
      }
      setInvitations((prev) => [data.invitation, ...prev]);
      showToast("Đã tạo link mời mới (hiệu lực 7 ngày)", "success");
    } finally {
      setCreatingLink(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    const res = await fetch(
      `/api/workspaces/invitations?invitationId=${encodeURIComponent(invitationId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) return;
    setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
    showToast("Đã thu hồi link mời", "info");
  }

  function handleCopyInvite(inv: WorkspaceInvitationItem) {
    const url = `${window.location.origin}/invite/${inv.token}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(inv.id);
    showToast("Đã sao chép đường dẫn mời", "success");
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/workspaces/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          email: email.trim(),
          role: inviteRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể mời thành viên", "error");
        return;
      }
      showToast("Đã thêm thành viên vào Workspace", "success");
      setEmail("");
      await onUpdated();
    } catch {
      showToast("Lỗi kết nối khi mời thành viên", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangeRole(memberId: string, role: RoleType) {
    setBusyMemberId(memberId);
    try {
      const res = await fetch("/api/workspaces/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, memberId, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể cập nhật vai trò", "error");
        return;
      }
      showToast("Đã cập nhật vai trò thành viên", "success");
      await onUpdated();
    } catch {
      showToast("Lỗi kết nối khi đổi vai trò", "error");
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember(memberId: string) {
    setBusyMemberId(memberId);
    try {
      const res = await fetch(
        `/api/workspaces/members?workspaceId=${encodeURIComponent(
          workspaceId
        )}&memberId=${encodeURIComponent(memberId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể xóa thành viên", "error");
        return;
      }
      showToast("Đã xóa thành viên khỏi Workspace", "success");
      setConfirmRemoveId(null);
      await onUpdated();
    } catch {
      showToast("Lỗi kết nối khi xóa thành viên", "error");
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleLeaveWorkspace() {
    setLeaving(true);
    try {
      const res = await fetch(
        `/api/workspaces/members?workspaceId=${encodeURIComponent(workspaceId)}&leave=1`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể rời Workspace", "error");
        return;
      }
      showToast(`Bạn đã rời khỏi Workspace "${workspaceName}"`, "info");
      onClose();
      await onUpdated();
      window.location.reload();
    } catch {
      showToast("Lỗi kết nối khi rời Workspace", "error");
    } finally {
      setLeaving(false);
    }
  }

  async function handleDeleteWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (deleteConfirmName.trim() !== workspaceName) return;
    setDeletingWorkspace(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          confirmName: deleteConfirmName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể xóa Workspace", "error");
        return;
      }
      showToast(`Đã xóa vĩnh viễn Workspace "${workspaceName}"`, "info");
      onClose();
      await onUpdated();
      window.location.reload();
    } catch {
      showToast("Lỗi kết nối khi xóa Workspace", "error");
    } finally {
      setDeletingWorkspace(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="members-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08] sticky top-0 bg-white/95 dark:bg-[#111114]/95 glass-surface backdrop-blur-md z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Users className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="members-modal-title" className="text-sm font-semibold tracking-[-0.01em]">
                Thành viên Workspace
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{workspaceName}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại thành viên"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isAdmin ? (
            <>
              <form
                onSubmit={handleInvite}
                className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#18181b] p-4 space-y-3"
              >
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300">
                  <UserPlus className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span>Mời thành viên đã có tài khoản</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    spellCheck={false}
                    aria-label="Email thành viên cần mời"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Nhập email người dùng…"
                    className="flex-1 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                  <select
                    aria-label="Chọn vai trò thành viên mới"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as RoleType)}
                    className="rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-2.5 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  >
                    <option value="MEMBER">MEMBER</option>
                    <option value="VIEWER">VIEWER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 text-xs font-semibold tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
                  >
                    {submitting ? "Đang mời…" : "Mời"}
                  </button>
                </div>
              </form>

              {/* Link mời cho người chưa có tài khoản */}
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/[0.07] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Link mời (cho người chưa có tài khoản)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Vai trò cho link mời"
                      value={linkRole}
                      onChange={(e) => setLinkRole(e.target.value as RoleType)}
                      className="rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-2 py-1 text-xs"
                    >
                      <option value="MEMBER">MEMBER</option>
                      <option value="VIEWER">VIEWER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <button
                      type="button"
                      disabled={creatingLink}
                      onClick={handleCreateInviteLink}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      {creatingLink ? "Đang tạo..." : "Tạo link mời"}
                    </button>
                  </div>
                </div>

                {invitations.length > 0 && (
                  <div className="space-y-1.5">
                    {invitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold">
                            {inv.role}
                          </span>
                          <span className="truncate text-slate-600 dark:text-zinc-400 font-mono text-[11px]">
                            /invite/{inv.token.slice(0, 12)}…
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyInvite(inv)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-zinc-200 cursor-pointer"
                          >
                            {copiedId === inv.id ? (
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedId === inv.id ? "Đã chép" : "Chép link"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevokeInvite(inv.id)}
                            title="Thu hồi link mời"
                            className="p-1 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#18181b]/70 px-3.5 py-2.5 text-xs text-slate-600 dark:text-zinc-400">
              <Shield className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
              <span>Chỉ quản trị viên (ADMIN) mới có thể mời hoặc thay đổi vai trò thành viên.</span>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
              Danh sách hiện tại ({members.length})
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-white/[0.08] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#18181b]/40">
              {members.map((m) => {
                const isSelf = m.user.id === currentUserId;
                const isBusy = busyMemberId === m.id;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
                        {m.user.name}{" "}
                        {isSelf && (
                          <span className="text-[10px] font-normal text-indigo-600 dark:text-indigo-400">
                            (Bạn)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                        {m.user.email}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isAdmin ? (
                        <>
                          <select
                            aria-label={`Vai trò của ${m.user.name}`}
                            disabled={isBusy}
                            value={m.role}
                            onChange={(e) =>
                              handleChangeRole(m.id, e.target.value as RoleType)
                            }
                            className="text-xs rounded-lg bg-white dark:bg-[#111114] text-slate-800 dark:text-zinc-100 border border-slate-200 dark:border-white/10 px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="MEMBER">MEMBER</option>
                            <option value="VIEWER">VIEWER</option>
                          </select>
                          {confirmRemoveId === m.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRemoveMember(m.id)}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-medium cursor-pointer"
                              >
                                Xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(null)}
                                className="px-1.5 py-1 text-[11px] text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Xóa ${m.user.name} khỏi Workspace`}
                              disabled={isBusy}
                              onClick={() => setConfirmRemoveId(m.id)}
                              className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 tactile-press cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-zinc-300">
                          {m.role}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Vùng nguy hiểm (Danger Zone): Rời Workspace & Xóa Workspace */}
          <div className="pt-4 border-t border-rose-200/80 dark:border-rose-500/25 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Vùng nguy hiểm (Quản trị Workspace)</span>
            </div>

            {/* Tự rời Workspace */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#18181b]/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                  Rời khỏi Workspace này
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Bạn sẽ mất quyền truy cập các dự án trong &quot;{workspaceName}&quot;.
                </p>
              </div>
              {confirmLeave ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={leaving}
                    onClick={handleLeaveWorkspace}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {leaving ? "Đang xử lý…" : "Xác nhận rời"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLeave(false)}
                    className="px-2 py-1.5 text-xs text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-medium cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Rời Workspace
                </button>
              )}
            </div>

            {/* Xóa Workspace (Chỉ ADMIN) */}
            {isAdmin && (
              <form
                onSubmit={handleDeleteWorkspace}
                className="rounded-xl border border-rose-300/80 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/[0.06] p-3.5 space-y-2.5"
              >
                <div>
                  <div className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                    Xóa vĩnh viễn Workspace
                  </div>
                  <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                    Thao tác này sẽ xóa toàn bộ Dự án, Sprint, Công việc và Thành viên. Nhập chính xác{" "}
                    <strong className="font-mono">{workspaceName}</strong> để xác nhận.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={deleteConfirmName}
                    onChange={(e) => setDeleteConfirmName(e.target.value)}
                    placeholder={`Nhập "${workspaceName}" để xác nhận…`}
                    className="flex-1 rounded-lg bg-white dark:bg-[#111114] border border-rose-300 dark:border-rose-500/30 px-3 py-1.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
                  />
                  <button
                    type="submit"
                    disabled={
                      deletingWorkspace ||
                      deleteConfirmName.trim() !== workspaceName
                    }
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    {deletingWorkspace ? "Đang xóa…" : "Xóa Workspace"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
