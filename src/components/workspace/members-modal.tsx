"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Crown,
  History,
  Link2,
  Loader2,
  LogOut,
  Shield,
  ShieldCheck,
  Table2,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  RoleType,
  WorkspaceAuditLogItem,
  WorkspaceInvitationItem,
  WorkspaceMemberItem,
} from "@/types/app";
import { useToast } from "@/components/ui/toast";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  AppRole,
  canManageTargetRole,
  hasPermission,
  PERMISSION_MATRIX_ROWS,
  ROLE_META,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface MembersModalProps {
  open: boolean;
  workspaceId: string;
  workspaceName: string;
  currentUserId: string;
  currentUserRole: RoleType;
  isAdmin: boolean;
  members: WorkspaceMemberItem[];
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

type ModalTab = "members" | "matrix" | "audit";

const ASSIGNABLE_ROLES: AppRole[] = ["ADMIN", "MANAGER", "MEMBER", "VIEWER"];
const ALL_ROLES: AppRole[] = ["OWNER", "ADMIN", "MANAGER", "MEMBER", "VIEWER"];

// Modal quản lý Thành viên 3 Tab: Thành viên & Transfer Ownership · Ma trận Quyền · Nhật ký Bảo mật
export function MembersModal({
  open,
  workspaceId,
  workspaceName,
  currentUserId,
  currentUserRole,
  isAdmin,
  members,
  onClose,
  onUpdated,
}: MembersModalProps) {
  const { showToast } = useToast();
  const { locale, t } = useI18n();
  const [activeTab, setActiveTab] = useState<ModalTab>("members");

  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<RoleType>("MEMBER");
  const [submitting, setSubmitting] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState<WorkspaceMemberItem | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const [invitations, setInvitations] = useState<WorkspaceInvitationItem[]>([]);
  const [linkRole, setLinkRole] = useState<RoleType>("MEMBER");
  const [creatingLink, setCreatingLink] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [auditLogs, setAuditLogs] = useState<WorkspaceAuditLogItem[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const canManageMembers = hasPermission(currentUserRole, "member:manage") || isAdmin;
  const canReadAudit = hasPermission(currentUserRole, "audit:read") || isAdmin;
  const isOwner = currentUserRole === "OWNER";

  const roleSelectOptions = ASSIGNABLE_ROLES.map((r) => ({
    value: r,
    label: locale === "vi" ? ROLE_META[r].labelVi : ROLE_META[r].labelEn,
    sublabel: locale === "vi" ? ROLE_META[r].descVi : ROLE_META[r].descEn,
    dotClass: ROLE_META[r].dotClass,
    badge: r,
  }));

  useEffect(() => {
    if (!open || !canManageMembers) return;
    let active = true;
    fetch(`/api/workspaces/invitations?workspaceId=${workspaceId}`)
      .then((res) => (res.ok ? res.json() : { invitations: [] }))
      .then((data) => {
        if (active) setInvitations(data.invitations ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, canManageMembers, workspaceId]);

  useEffect(() => {
    if (!open || activeTab !== "audit" || !canReadAudit) return;
    let active = true;
    async function loadAudit() {
      setLoadingAudit(true);
      try {
        const res = await fetch(`/api/workspaces/audit?workspaceId=${workspaceId}`);
        const data = res.ok ? await res.json() : { logs: [] };
        if (active) setAuditLogs(data.logs ?? []);
      } catch {
        if (active) setAuditLogs([]);
      } finally {
        if (active) setLoadingAudit(false);
      }
    }
    void loadAudit();
    return () => {
      active = false;
    };
  }, [open, activeTab, canReadAudit, workspaceId]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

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
        showToast(data.error ?? "Failed to invite member", "error");
        return;
      }
      setEmail("");
      showToast(
        locale === "vi"
          ? `Đã thêm ${data.member.user.name} vào Workspace`
          : `Added ${data.member.user.name} to Workspace`,
        "success"
      );
      await onUpdated();
    } finally {
      setSubmitting(false);
    }
  }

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
        showToast(data.error ?? "Failed to create invite link", "error");
        return;
      }
      setInvitations((prev) => [data.invitation, ...prev]);
      showToast(
        locale === "vi" ? "Đã tạo đường dẫn mời mới" : "Invite link created",
        "success"
      );
    } finally {
      setCreatingLink(false);
    }
  }

  async function handleCopyInvite(inv: WorkspaceInvitationItem) {
    const url = `${window.location.origin}/invite/${inv.token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(inv.id);
    showToast(
      locale === "vi" ? "Đã sao chép liên kết mời" : "Invite link copied",
      "success"
    );
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleRevokeInvite(invitationId: string) {
    const res = await fetch(`/api/workspaces/invitations?id=${invitationId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
      showToast(locale === "vi" ? "Đã thu hồi liên kết mời" : "Invite link revoked", "info");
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
        showToast(data.error ?? "Failed to update role", "error");
        return;
      }
      showToast(
        locale === "vi" ? "Đã cập nhật vai trò thành viên" : "Member role updated",
        "success"
      );
      await onUpdated();
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember(memberId: string) {
    setBusyMemberId(memberId);
    try {
      const res = await fetch(
        `/api/workspaces/members?workspaceId=${workspaceId}&memberId=${memberId}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Failed to remove member", "error");
        return;
      }
      setConfirmRemoveId(null);
      showToast(
        locale === "vi" ? "Đã xóa thành viên khỏi Workspace" : "Member removed",
        "success"
      );
      await onUpdated();
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleTransferOwnership() {
    if (!transferTarget) return;
    setTransferring(true);
    try {
      const res = await fetch("/api/workspaces/transfer-ownership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          targetMemberId: transferTarget.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Failed to transfer ownership", "error");
        return;
      }
      setTransferTarget(null);
      showToast(
        locale === "vi"
          ? `Đã chuyển quyền OWNER cho ${data.newOwnerName}`
          : `Transferred OWNER role to ${data.newOwnerName}`,
        "success"
      );
      await onUpdated();
    } finally {
      setTransferring(false);
    }
  }

  async function handleSelfLeave() {
    setBusyMemberId("self");
    try {
      const res = await fetch(
        `/api/workspaces/members?workspaceId=${workspaceId}&leave=1`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Cannot leave Workspace", "error");
        return;
      }
      showToast(locale === "vi" ? "Bạn đã rời khỏi Workspace" : "Left Workspace", "info");
      await onUpdated();
      onClose();
    } finally {
      setBusyMemberId(null);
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
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl modal-surface"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Users className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="members-modal-title" className="text-sm font-semibold">
                {t.members.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Workspace: {workspaceName}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Tab điều hướng */}
        <div className="px-6 pt-3 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={cn(
              "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer",
              activeTab === "members"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            )}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            {t.members.tabMembers} ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("matrix")}
            className={cn(
              "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer",
              activeTab === "matrix"
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            )}
          >
            <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
            {t.members.tabMatrix}
          </button>
          {canReadAudit && (
            <button
              type="button"
              onClick={() => setActiveTab("audit")}
              className={cn(
                "px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                activeTab === "audit"
                  ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                  : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
              )}
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              {t.members.tabAudit}
            </button>
          )}
        </div>

        {/* Nội dung Tab */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === "members" && (
            <>
              {canManageMembers ? (
                <>
                  <form
                    onSubmit={handleInvite}
                    className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b]/70 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300">
                      <UserPlus className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                      <span>{t.members.inviteExisting}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="email"
                        required
                        spellCheck={false}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="user@example.com"
                        className="flex-1 rounded-lg bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      />
                      <CustomSelect
                        ariaLabel="Role"
                        value={inviteRole}
                        onChange={(val) => setInviteRole(val as RoleType)}
                        options={roleSelectOptions}
                        searchable={false}
                        size="sm"
                        className="w-40 bg-white dark:bg-[#111114]"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 text-xs font-semibold cursor-pointer"
                      >
                        {submitting ? t.common.loading : t.members.inviteBtn}
                      </button>
                    </div>
                  </form>

                  <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/[0.07] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                        <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.members.inviteLinks}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CustomSelect
                          ariaLabel="Invite link role"
                          value={linkRole}
                          onChange={(val) => setLinkRole(val as RoleType)}
                          options={roleSelectOptions}
                          searchable={false}
                          size="xs"
                          className="w-36 bg-white dark:bg-[#111114]"
                        />
                        <button
                          type="button"
                          disabled={creatingLink}
                          onClick={handleCreateInviteLink}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          {creatingLink ? t.common.loading : t.members.createLink}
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
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-zinc-200 cursor-pointer"
                              >
                                {copiedId === inv.id ? (
                                  <Check className="w-3 h-3 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{copiedId === inv.id ? t.members.copied : t.members.copyLink}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRevokeInvite(inv.id)}
                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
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
                  <Shield className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{t.members.onlyAdminNotice}</span>
                </div>
              )}

              {/* Hộp xác nhận Chuyển quyền sở hữu */}
              {transferTarget && (
                <div className="rounded-xl border border-violet-300 dark:border-violet-500/40 bg-violet-50/80 dark:bg-violet-500/10 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-violet-800 dark:text-violet-200">
                    <Crown className="w-4 h-4" aria-hidden="true" />
                    {t.members.confirmTransferTitle} ({transferTarget.user.name})
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-300">
                    {t.members.confirmTransferDesc}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={transferring}
                      onClick={() => void handleTransferOwnership()}
                      className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {transferring ? t.common.loading : t.members.confirmTransferBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferTarget(null)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                </div>
              )}

              {/* Danh sách thành viên */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
                  {t.members.currentMembers} ({members.length})
                </div>
                <div className="divide-y divide-slate-200/80 dark:divide-white/[0.08] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#18181b]/40">
                  {members.map((m) => {
                    const isSelf = m.user.id === currentUserId;
                    const isBusy = busyMemberId === m.id;
                    const canManageThis = canManageTargetRole(currentUserRole, m.role);
                    const meta = ROLE_META[m.role as AppRole] ?? ROLE_META.MEMBER;

                    return (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate flex items-center gap-1.5">
                            <span>{m.user.name}</span>
                            {isSelf && (
                              <span className="text-[10px] font-normal text-indigo-600 dark:text-indigo-400">
                                ({t.common.you})
                              </span>
                            )}
                            {m.user.jobTitle && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-zinc-400 font-normal">
                                {m.user.jobTitle}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                            {m.user.email}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {m.role === "OWNER" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30">
                              <Crown className="w-3 h-3" aria-hidden="true" />
                              OWNER
                            </span>
                          ) : canManageThis ? (
                            <>
                              <CustomSelect
                                ariaLabel={`Role of ${m.user.name}`}
                                disabled={isBusy}
                                value={m.role}
                                onChange={(val) =>
                                  handleChangeRole(m.id, val as RoleType)
                                }
                                options={roleSelectOptions}
                                searchable={false}
                                size="xs"
                                align="right"
                                className="w-36 bg-white dark:bg-[#111114]"
                              />
                              {isOwner && !isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setTransferTarget(m)}
                                  title={t.members.transferOwnership}
                                  className="p-1.5 rounded-lg border border-violet-300/70 dark:border-violet-500/30 text-violet-600 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/15 cursor-pointer"
                                >
                                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {confirmRemoveId === m.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleRemoveMember(m.id)}
                                    className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-medium cursor-pointer"
                                  >
                                    {t.common.delete}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveId(null)}
                                    className="px-1.5 py-1 text-[11px] text-slate-500 cursor-pointer"
                                  >
                                    {t.common.cancel}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmRemoveId(m.id)}
                                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </>
                          ) : (
                            <span
                              className={cn(
                                "text-[11px] font-semibold px-2.5 py-1 rounded-full border",
                                meta.badgeClass
                              )}
                            >
                              {m.role}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Rời Workspace (không hiện cho OWNER) */}
              {!isOwner && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.08] flex justify-end">
                  {confirmLeave ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyMemberId === "self"}
                        onClick={() => void handleSelfLeave()}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        {t.common.confirm}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmLeave(false)}
                        className="text-xs text-slate-500 cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmLeave(true)}
                      className="inline-flex items-center gap-1.5 text-xs text-rose-500 hover:text-rose-400 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      {locale === "vi" ? "Rời khỏi Workspace này" : "Leave this Workspace"}
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* TAB 2: Bảng Ma trận Quyền 5 vai trò x 15 nhóm hành động */}
          {activeTab === "matrix" && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#18181b] border-b border-slate-200 dark:border-white/10">
                    <th className="py-2.5 px-3 font-semibold text-slate-600 dark:text-zinc-300">
                      {locale === "vi" ? "Quyền hạn" : "Capability"}
                    </th>
                    {ALL_ROLES.map((r) => (
                      <th key={r} className="py-2.5 px-2 text-center font-mono text-[10px] font-semibold">
                        <span className={cn("px-1.5 py-0.5 rounded border", ROLE_META[r].badgeClass)}>
                          {r}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                  {PERMISSION_MATRIX_ROWS.map((row) => (
                    <tr key={row.permission} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-800 dark:text-zinc-200">
                          {locale === "vi" ? row.labelVi : row.labelEn}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">
                          {row.permission}
                        </div>
                      </td>
                      {ALL_ROLES.map((r) => {
                        const ok = hasPermission(r, row.permission);
                        return (
                          <td key={r} className="py-2 px-2 text-center">
                            {ok ? (
                              <Check className="w-4 h-4 text-emerald-500 mx-auto" aria-label="Allowed" />
                            ) : (
                              <span className="text-slate-300 dark:text-zinc-700">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: Nhật ký Bảo mật & Phân quyền */}
          {activeTab === "audit" && (
            <div className="space-y-2.5">
              {loadingAudit ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  {t.common.loading}
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
                  {t.members.noAuditLogs}
                </div>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#18181b]/70 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-hidden="true" />
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold">
                          {log.action}
                        </span>
                        <span className="text-xs font-medium text-slate-800 dark:text-zinc-200">
                          {log.actor.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400 pl-5">
                        {log.detail}
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-zinc-500 shrink-0 tabular-nums">
                      {new Date(log.createdAt).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
