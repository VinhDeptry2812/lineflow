import gsap from "gsap";

// Cấu hình chuyển động GSAP 60fps chuẩn Snappy Pro cho toàn bộ ứng dụng Lineflow
// Nguyên tắc: chỉ biến đổi thuộc tính GPU (transform, opacity), tôn trọng prefers-reduced-motion

export const MOTION = {
  // Thời lượng tinh gọn kiểu Linear (160ms – 280ms)
  fast: 0.16,
  base: 0.22,
  slow: 0.28,
  kpiCount: 0.45,
  // Độ trễ stagger nhỏ giữa các phần tử (tổng thời gian luôn < 280ms)
  stagger: 0.025,
  // Số phần tử tối đa áp dụng stagger để không gây lag trên danh sách dài
  maxStaggerItems: 12,
  // Đường cong easing đồng nhất
  easeOut: "power3.out",
  easeIn: "power2.in",
  easeCount: "power2.out",
} as const;

// Kiểm tra người dùng có bật chế độ giảm chuyển động trên hệ điều hành hay không
export function shouldReduceMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Hiệu ứng mở Modal 2 chiều (backdrop + surface) 60fps chỉ dùng GPU opacity/transform
 */
export function animateModalEnter(
  backdrop: HTMLElement | null,
  surface: HTMLElement | null
): void {
  if (!backdrop && !surface) return;
  if (shouldReduceMotion()) {
    if (backdrop) gsap.set(backdrop, { opacity: 1 });
    if (surface) gsap.set(surface, { opacity: 1, y: 0, scale: 1 });
    return;
  }
  if (backdrop) {
    gsap.fromTo(
      backdrop,
      { opacity: 0 },
      { opacity: 1, duration: MOTION.fast, ease: "power2.out", overwrite: "auto" }
    );
  }
  if (surface) {
    gsap.fromTo(
      surface,
      { opacity: 0, y: 10, scale: 0.975 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: MOTION.base,
        ease: MOTION.easeOut,
        clearProps: "transform",
        overwrite: "auto",
      }
    );
  }
}

/**
 * Hiệu ứng đóng Modal 2 chiều trước khi unmount, gọi callback onComplete khi hoàn tất
 */
export function animateModalExit(
  backdrop: HTMLElement | null,
  surface: HTMLElement | null,
  onComplete: () => void
): void {
  if ((!backdrop && !surface) || shouldReduceMotion()) {
    onComplete();
    return;
  }
  const tl = gsap.timeline({ onComplete });
  if (surface) {
    tl.to(
      surface,
      {
        opacity: 0,
        y: 8,
        scale: 0.975,
        duration: MOTION.fast,
        ease: MOTION.easeIn,
        overwrite: "auto",
      },
      0
    );
  }
  if (backdrop) {
    tl.to(
      backdrop,
      {
        opacity: 0,
        duration: MOTION.fast,
        ease: MOTION.easeIn,
        overwrite: "auto",
      },
      0
    );
  }
}

/**
 * Hiệu ứng chuyển đổi nội dung tab bên trong Modal mượt và gọn (không giật layout)
 */
export function animateTabPanelEnter(panel: HTMLElement | null): void {
  if (!panel) return;
  if (shouldReduceMotion()) {
    gsap.set(panel, { opacity: 1, y: 0 });
    return;
  }
  gsap.fromTo(
    panel,
    { opacity: 0, y: 6 },
    {
      opacity: 1,
      y: 0,
      duration: MOTION.fast,
      ease: MOTION.easeOut,
      clearProps: "transform",
      overwrite: "auto",
    }
  );
}
