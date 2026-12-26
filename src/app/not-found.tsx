import Link from "next/link";
import { Compass, Home } from "lucide-react";

// Trang 404 khi truy cập đường dẫn không tồn tại
export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-2xl border border-teal-500/25 bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-mono font-semibold uppercase tracking-widest text-teal-500">
            Lỗi 404
          </p>
          <h1 className="text-lg font-semibold">Không tìm thấy trang yêu cầu</h1>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Đường dẫn bạn truy cập không tồn tại hoặc đã bị di chuyển trong hệ thống LineFlow AI.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 text-xs font-semibold hover:brightness-110 transition"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            Quay về không gian làm việc
          </Link>
        </div>
      </div>
    </div>
  );
}
