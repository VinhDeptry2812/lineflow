"use client";

import { useEffect } from "react";
import { Command } from "cmdk";
import { FolderKanban, Moon, Plus, Search, Sparkles, Sun } from "lucide-react";
import { ProjectItem, TaskItem } from "@/types/app";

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

// Hộp thoại lệnh nhanh Ctrl+K / Cmd+K kiểu Linear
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
      aria-label="Bảng lệnh nhanh"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] bg-black/70 backdrop-blur-sm p-4 overscroll-contain modal-backdrop"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-teal-500/25 border-t-teal-400/30 bg-[#081311]/95 glass-surface text-emerald-50 shadow-2xl overflow-hidden modal-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="w-full">
          <div className="flex items-center border-b border-zinc-800 px-3">
            <Search className="w-4 h-4 text-zinc-500 mr-2 shrink-0" aria-hidden="true" />
            <Command.Input
              autoFocus
              placeholder="Tìm công việc, chuyển dự án hoặc chạy lệnh nhanh…"
              className="w-full py-3 text-sm bg-transparent focus:outline-none placeholder:text-zinc-500"
            />
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2 space-y-2">
            <Command.Empty className="py-6 text-center text-xs text-zinc-500">
              Không tìm thấy kết quả phù hợp.
            </Command.Empty>

            <Command.Group
              heading="Hành động nhanh"
              className="text-[11px] font-medium text-zinc-500 px-2 py-1"
            >
              {canEdit && (
                <>
                  <Command.Item
                    onSelect={() => {
                      onOpenChange(false);
                      onOpenCreateTask();
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-zinc-200 aria-selected:bg-indigo-600/20 aria-selected:text-indigo-300 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Tạo công việc mới
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      onOpenChange(false);
                      onOpenAiModal();
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-zinc-200 aria-selected:bg-indigo-600/20 aria-selected:text-indigo-300 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    AI Chia nhỏ công việc từ mô tả
                  </Command.Item>
                </>
              )}
              <Command.Item
                onSelect={() => {
                  onOpenChange(false);
                  onToggleTheme();
                }}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-zinc-200 aria-selected:bg-indigo-600/20 aria-selected:text-indigo-300 cursor-pointer"
              >
                <Sun className="w-4 h-4 hidden dark:block" />
                <Moon className="w-4 h-4 block dark:hidden" />
                Chuyển giao diện Sáng / Tối
              </Command.Item>
            </Command.Group>

            {projects.length > 0 && (
              <Command.Group
                heading="Dự án"
                className="text-[11px] font-medium text-zinc-500 px-2 py-1"
              >
                {projects.map((p) => (
                  <Command.Item
                    key={p.id}
                    onSelect={() => {
                      onSelectProject(p.id);
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-zinc-200 aria-selected:bg-zinc-800 cursor-pointer"
                  >
                    <FolderKanban className="w-4 h-4 text-zinc-400" />
                    <span className="font-mono text-xs text-zinc-400">{p.key}</span>
                    <span>{p.name}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {tasks.length > 0 && (
              <Command.Group
                heading="Công việc trong dự án hiện tại"
                className="text-[11px] font-medium text-zinc-500 px-2 py-1"
              >
                {tasks.slice(0, 10).map((t) => (
                  <Command.Item
                    key={t.id}
                    onSelect={() => {
                      onSelectTask(t);
                      onOpenChange(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-zinc-200 aria-selected:bg-zinc-800 cursor-pointer"
                  >
                    <span className="font-mono text-xs text-indigo-400">{t.code}</span>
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
