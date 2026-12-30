"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface LineflowMarkProps {
  /** Kích thước biểu tượng (px) */
  size?: number;
  className?: string;
}

/**
 * Biểu tượng thương hiệu riêng của Lineflow (Kinetic Flow Ribbon)
 * Thiết kế chữ "L" hình học kết hợp 2 dải dòng chảy song song sắc nét trên nền Indigo
 */
export function LineflowMark({ size = 24, className }: LineflowMarkProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `lf-bg-${uid}`;
  const sheenId = `lf-sheen-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(
        "shrink-0 select-none transition-transform duration-200 ease-out",
        className
      )}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="3"
          y1="2"
          x2="29"
          y2="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="52%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#3730A3" />
        </linearGradient>
        <linearGradient
          id={sheenId}
          x1="16"
          y1="0"
          x2="16"
          y2="16"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Khối vuông bo góc nền Indigo có viền sáng tinh tế phía trên */}
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill={`url(#${bgId})`} />
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        stroke={`url(#${sheenId})`}
        strokeWidth="1"
      />

      {/* Dải chính chữ L vững chắc (biểu trưng cho Line & kỷ luật quy trình) */}
      <path
        d="M9.5 8.5C9.5 7.67157 10.1716 7 11 7H12.25C13.0784 7 13.75 7.67157 13.75 8.5V19.75C13.75 20.3023 14.1977 20.75 14.75 20.75H22.25C23.0784 20.75 23.75 21.4216 23.75 22.25V23.25C23.75 24.0784 23.0784 24.75 22.25 24.75H12.5C10.8431 24.75 9.5 23.4069 9.5 21.75V8.5Z"
        fill="#FFFFFF"
      />

      {/* Dải dòng chảy phụ song song hướng về phía trước (biểu trưng cho Flow) */}
      <path
        d="M16.5 14.75C16.5 13.9216 17.1716 13.25 18 13.25H22.5C23.3284 13.25 24 13.9216 24 14.75V15.5C24 16.3284 23.3284 17 22.5 17H18C17.1716 17 16.5 16.3284 16.5 15.5V14.75Z"
        fill="#FFFFFF"
        fillOpacity="0.72"
      />

      {/* Điểm nhấn dòng chảy năng lượng ở góc trên phải */}
      <circle cx="21.75" cy="9.25" r="2" fill="#C7D2FE" />
    </svg>
  );
}

interface LineflowBrandProps {
  /** Kích thước bộ nhận diện: sm (Sidebar), md (Guide/Header), lg (Auth Hero) */
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  className?: string;
}

const SIZE_STYLES = {
  sm: {
    mark: 24,
    text: "text-sm font-semibold tracking-[-0.02em]",
    gap: "gap-2",
  },
  md: {
    mark: 28,
    text: "text-sm font-bold tracking-[-0.02em]",
    gap: "gap-2.5",
  },
  lg: {
    mark: 40,
    text: "text-lg font-bold tracking-[-0.025em]",
    gap: "gap-3",
  },
} as const;

/**
 * Bộ nhận diện thương hiệu hoàn chỉnh gồm biểu tượng Kinetic Flow Ribbon và tên Lineflow
 */
export function LineflowBrand({
  size = "sm",
  subtitle,
  className,
}: LineflowBrandProps) {
  const spec = SIZE_STYLES[size];
  return (
    <div className={cn("group inline-flex items-center min-w-0", spec.gap, className)}>
      <LineflowMark
        size={spec.mark}
        className="shadow-xs shadow-indigo-600/25 rounded-[8px] group-hover:scale-[1.04]"
      />
      <div className="min-w-0">
        <span
          className={cn(
            "block text-slate-900 dark:text-zinc-50 leading-tight truncate",
            spec.text
          )}
          translate="no"
        >
          Lineflow
        </span>
        {subtitle && (
          <span className="block text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
