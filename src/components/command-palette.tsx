"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { BookOpen, FolderKanban, Moon, Plus, Search, Sparkles, Sun } from "lucide-react";
import { ProjectItem, TaskItem } from "@/types/app";
import { useI18n } from "@/components/providers/i18n-provider";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectItem[];
  tasks: TaskItem[];
  canEdit: boolean;
  onSelectProject: (projectId: string) => void;
  onSelectTask: (task: TaskItem) => void;
  onOpenCreateTask: () => void;
  onOpenAiModal: () => void;
  onToggleTheme: () => void;
}

// Hộp thoại lệnh nhanh Ctrl+K / Cmd+K chuẩn Precision (hỗ trợ đầy đủ Light & Dark Mode)
export function CommandPalette({
  open,
  onOpenChange,
  projects,
  tasks,
  canEdit,
  onSelectProject,
  onSelectTask,
  onOpenCreateTask,
  onOpenAiModal,
  onToggleTheme,
}: CommandPaletteProps) {
  const { t, locale } = useI18n();
  const router = useRouter();
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.nav.quickFind}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overscroll-contain modal-backdrop"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl overflow-hidden modal-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="w-full">
          <div className="flex items-center border-b border-slate-200/80 dark:border-white/[0.08] px-3.5">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-zinc-500 mr-2.5 shrink-0"
              aria-hidden="true"
            />
            <Command.Input
              autoFocus
              placeholder={t.modals.commandPlaceholder}
              className="w-full py-3.5 text-sm bg-transparent text-slate-900 dark:text-zinc-100 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-zinc-500"
            />
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-zinc-400 border border-slate-200 dark:border-white/10">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2 space-y-2">
            <Command.Empty className="py-8 text-center text-xs text-slate-500 dark:text-zinc-500">
              {t.modals.commandNoResults}
            </Command.Empty>

            <Command.Group
              heading={t.modals.commandGroupActions}
              className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 px-2 py-1"
            >
              {canEdit && (
                <>
                  <Command.Item
                    onSelect={() => {
                      onOpenChange(false);
                      onOpenCreateTask();
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-700 dark:text-zinc-200 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-500/20 aria-selected:text-indigo-700 dark:aria-selected:text-indigo-300 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                    {t.task.createTitle}
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      onOpenChange(false);
                      onOpenAiModal();
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-700 dark:text-zinc-200 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-500/20 aria-selected:text-indigo-700 dark:aria-selected:text-indigo-300 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
                    {t.ai.generator.title}
                  </Command.Item>
                </>
              )}
              <Command.Item
                onSelect={() => {
                  onOpenChange(false);
                  onToggleTheme();
                }}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-700 dark:text-zinc-200 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-500/20 aria-selected:text-indigo-700 dark:aria-selected:text-indigo-300 cursor-pointer"
              >
                <Sun className="w-4 h-4 hidden dark:block text-amber-400" aria-hidden="true" />
                <Moon className="w-4 h-4 block dark:hidden text-indigo-500" aria-hidden="true" />
                {t.common.lightMode} / {t.common.darkMode}
              </Command.Item>
              <Command.Item
                value="guide help documentation huong dan su dung"
                onSelect={() => {
                  onOpenChange(false);
                  router.push("/guide");
                }}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-700 dark:text-zinc-200 aria-selected:bg-indigo-50 dark:aria-selected:bg-indigo-500/20 aria-selected:text-indigo-700 dark:aria-selected:text-indigo-300 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
                {locale === "vi" ? "Hướng dẫn sử dụng (/guide)" : "User Guide (/guide)"}
              </Command.Item>
            </Command.Group>

            {projects.length > 0 && (
              <Command.Group
                heading={t.nav.projects}
                className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 px-2 py-1"
              >
                {projects.map((p) => (
                  <Command.Item
                    key={p.id}
                    onSelect={() => {
                      onSelectProject(p.id);
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-700 dark:text-zinc-200 aria-selected:bg-slate-100 dark:aria-selected:bg-white/[0.06] cursor-pointer"
                  >
                    <FolderKanban className="w-4 h-4 text-slate-400 dark:text-zinc-400" aria-hidden="true" />
                    <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">{p.key}</span>
                    <span>{p.name}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {tasks.length > 0 && (
              <Command.Group
                heading={t.modals.commandGroupTasks}
                className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 px-2 py-1"
              >
                {tasks.slice(0, 10).map((t) => (
                  <Command.Item
                    key={t.id}
                    onSelect={() => {
                      onSelectTask(t);
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-700 dark:text-zinc-200 aria-selected:bg-slate-100 dark:aria-selected:bg-white/[0.06] cursor-pointer"
                  >
                    <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 shrink-0">{t.code}</span>
                    <span className="truncate">{t.title}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
