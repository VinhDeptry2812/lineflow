"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeVietnameseText } from "@/lib/ai";
import { useI18n } from "@/components/providers/i18n-provider";

export interface CustomSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  dotClass?: string;
  icon?: React.ReactNode;
  avatarUrl?: string | null;
  avatarFallback?: string;
  badge?: string;
  disabled?: boolean;
  keywords?: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  size?: "xs" | "sm" | "md";
  ariaLabel?: string;
  id?: string;
  className?: string;
  menuClassName?: string;
  align?: "left" | "right";
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  openUpward: boolean;
}

// Component Dropdown tùy chỉnh chuẩn Linear / Precision Minimal (Portal chống cắt, Auto-flip, Searchable, WCAG Keyboard)
export function CustomSelect({
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  searchable,
  searchPlaceholder,
  emptyText,
  size = "sm",
  ariaLabel,
  id,
  className,
  menuClassName,
  align = "left",
}: CustomSelectProps) {
  const { t } = useI18n();
  const resolvedPlaceholder = placeholder ?? t.common.selectOption;
  const resolvedSearchPlaceholder = searchPlaceholder ?? t.common.searchOptions;
  const resolvedEmptyText = emptyText ?? t.common.noMatchingOptions;
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [pos, setPos] = useState<MenuPosition | null>(null);

  // Tự động bật tìm kiếm nếu danh sách dài (> 6 mục) trừ khi truyền tường minh false
  const enableSearch = searchable ?? options.length > 6;

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return options;
    const needle = normalizeVietnameseText(trimmed);
    return options.filter((o) => {
      const hay = normalizeVietnameseText(
        `${o.label} ${o.sublabel ?? ""} ${o.badge ?? ""} ${o.keywords ?? ""}`
      );
      return hay.includes(needle);
    });
  }, [options, query]);

  // Tính toán vị trí popup qua Portal và tự động lật lên trên nếu gần mép dưới viewport
  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const estimatedHeight = Math.min(300, (enableSearch ? 46 : 12) + options.length * 36);
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const minWidth = Math.max(rect.width, 180);
    const width = Math.min(minWidth, viewportWidth - 24);
    let left = align === "right" ? rect.right - width : rect.left;
    if (left + width > viewportWidth - 12) {
      left = Math.max(12, viewportWidth - width - 12);
    }
    if (left < 12) left = 12;

    const top = openUpward
      ? Math.max(12, rect.top - 6)
      : Math.min(viewportHeight - 12, rect.bottom + 6);

    setPos({ top, left, width, openUpward });
  }, [align, enableSearch, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  // Cập nhật vị trí khi cuộn hoặc thay đổi kích thước màn hình, và đóng khi click ra ngoài
  useEffect(() => {
    if (!open) return;

    const handleScrollOrResize = () => updatePosition();
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [open, updatePosition]);

  // Focus ô tìm kiếm khi mở menu (nếu searchable)
  useEffect(() => {
    if (!open) return;
    if (enableSearch) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [open, enableSearch]);

  const handleOpen = useCallback(() => {
    if (disabled) return;
    setQuery("");
    const currentIdx = options.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : 0);
    setOpen(true);
  }, [disabled, options, value]);

  const handleClose = useCallback(() => {
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  }, []);

  const handleSelect = useCallback(
    (opt: CustomSelectOption) => {
      if (opt.disabled) return;
      onChange(opt.value);
      setOpen(false);
      setQuery("");
      triggerRef.current?.focus();
    },
    [onChange]
  );

  // Điều hướng bàn phím chuẩn WCAG (ArrowDown / ArrowUp / Home / End / Enter / Escape)
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!open) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleOpen();
        }
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredOptions.length === 0
            ? 0
            : (prev - 1 + filteredOptions.length) % filteredOptions.length
        );
      } else if (e.key === "Home") {
        e.preventDefault();
        setActiveIndex(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setActiveIndex(Math.max(0, filteredOptions.length - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = filteredOptions[activeIndex];
        if (item && !item.disabled) {
          handleSelect(item);
        }
      }
    },
    [open, handleOpen, handleClose, filteredOptions, activeIndex, handleSelect]
  );

  const sizeClasses =
    size === "xs"
      ? "px-2 py-1 text-[11px] rounded-md gap-1.5"
      : size === "md"
      ? "px-3 py-2 text-sm rounded-xl gap-2"
      : "px-2.5 py-1.5 text-xs rounded-lg gap-2";

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        disabled={disabled}
        onClick={() => (open ? handleClose() : handleOpen())}
        onKeyDown={handleKeyDown}
        className={cn(
          "inline-flex items-center justify-between border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#18181b] text-slate-800 dark:text-zinc-100 hover:border-slate-300 dark:hover:border-white/20 hover:bg-white dark:hover:bg-[#1f1f24] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer select-none",
          sizeClasses,
          className
        )}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          {selectedOption?.dotClass && (
            <span
              aria-hidden="true"
              className={cn("w-2 h-2 rounded-full shrink-0", selectedOption.dotClass)}
            />
          )}
          {selectedOption?.icon && (
            <span className="shrink-0 flex items-center" aria-hidden="true">
              {selectedOption.icon}
            </span>
          )}
          {selectedOption?.avatarFallback && (
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[9px] font-semibold flex items-center justify-center shrink-0"
            >
              {selectedOption.avatarFallback}
            </span>
          )}
          <span
            className={cn(
              "truncate",
              !selectedOption && "text-slate-400 dark:text-zinc-500"
            )}
          >
            {selectedOption ? selectedOption.label : resolvedPlaceholder}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0 transition-transform duration-150",
            open && "rotate-180 text-indigo-500"
          )}
        />
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            onKeyDown={handleKeyDown}
            style={{
              position: "fixed",
              top: pos.openUpward ? undefined : pos.top,
              bottom: pos.openUpward ? window.innerHeight - pos.top : undefined,
              left: pos.left,
              width: pos.width,
              zIndex: 9999,
            }}
            className={cn(
              "rounded-xl border border-slate-200/95 dark:border-white/12 bg-white dark:bg-[#141418] text-slate-900 dark:text-zinc-100 shadow-xl shadow-slate-900/12 dark:shadow-black/55 overflow-hidden",
              menuClassName
            )}
          >
            {enableSearch && (
              <div className="p-2 border-b border-slate-200/80 dark:border-white/[0.08]">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActiveIndex(0);
                    }}
                    placeholder={resolvedSearchPlaceholder}
                    aria-label={resolvedSearchPlaceholder}
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#1b1b22] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                  />
                </div>
              </div>
            )}

            <div
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              className="max-h-60 overflow-y-auto p-1 space-y-0.5 overscroll-contain"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-400 dark:text-zinc-500">
                  {resolvedEmptyText}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(opt)}
                      className={cn(
                        "w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                        isSelected
                          ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 font-medium"
                          : isActive
                          ? "bg-slate-100 dark:bg-white/[0.07] text-slate-900 dark:text-zinc-100"
                          : "text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {opt.dotClass && (
                          <span
                            aria-hidden="true"
                            className={cn("w-2 h-2 rounded-full shrink-0", opt.dotClass)}
                          />
                        )}
                        {opt.icon && (
                          <span className="shrink-0 flex items-center" aria-hidden="true">
                            {opt.icon}
                          </span>
                        )}
                        {opt.avatarFallback && (
                          <span
                            aria-hidden="true"
                            className="w-5 h-5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold flex items-center justify-center shrink-0"
                          >
                            {opt.avatarFallback}
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate">{opt.label}</span>
                          {opt.sublabel && (
                            <span className="block text-[10px] text-slate-400 dark:text-zinc-500 truncate">
                              {opt.sublabel}
                            </span>
                          )}
                        </span>
                      </span>

                      <span className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.08] text-slate-500 dark:text-zinc-400">
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && (
                          <Check
                            className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
