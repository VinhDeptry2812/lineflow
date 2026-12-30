"use client";

import { cn } from "@/lib/utils";

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Nút gạt Toggle Switch chuẩn Linear hỗ trợ bàn phím và màn hình đọc (role="switch")
 */
export function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  id,
  ariaLabel,
  size = "md",
  className,
}: ToggleSwitchProps) {
  const isSm = size === "sm";

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full border transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#111114]",
        isSm ? "h-5 w-9" : "h-5.5 w-10",
        checked
          ? "bg-indigo-600 border-indigo-600 dark:bg-indigo-500 dark:border-indigo-500"
          : "bg-slate-200/90 border-slate-300/80 dark:bg-white/[0.1] dark:border-white/[0.14]",
        disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none inline-block rounded-full bg-white shadow-xs transition-transform duration-200 ease-out will-change-transform",
          isSm ? "h-3.5 w-3.5" : "h-4 w-4",
          checked
            ? isSm
              ? "translate-x-[17px]"
              : "translate-x-[19px]"
            : "translate-x-[2px]"
        )}
      />
    </button>
  );
}
