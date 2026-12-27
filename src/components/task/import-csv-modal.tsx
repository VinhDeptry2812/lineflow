"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import {
  buildSampleImportCsv,
  CsvParseResult,
  parseTasksCsv,
} from "@/lib/csv";
import { useToast } from "@/components/ui/toast";

interface ImportCsvModalProps {
  open: boolean;
  projectId: string;
  onClose: () => void;
  onImported: () => Promise<void> | void;
}

// Modal nhập hàng loạt công việc từ tệp CSV kèm xem trước và kiểm tra lỗi từng dòng
export function ImportCsvModal({
  open,
  projectId,
  onClose,
  onImported,
}: ImportCsvModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState("");
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [importing, setImporting] = useState(false);

  if (!open) return null;

  function handleDownloadSample() {
    const csv = buildSampleImportCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "lineflow-import-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setParseResult(parseTasksCsv(text));
  }

  async function handleConfirmImport() {
    if (!parseResult || parseResult.validRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/tasks/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          rows: parseResult.validRows.slice(0, 100),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Không thể nhập tệp CSV", "error");
        return;
      }
      showToast(
        `Đã nhập thành công ${data.createdCount} công việc từ CSV`,
        "success"
      );
      setParseResult(null);
      setFileName("");
      await onImported();
      onClose();
    } catch {
      showToast("Lỗi kết nối khi nhập CSV", "error");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-csv-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111114] text-slate-900 dark:text-zinc-100 shadow-2xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <FileSpreadsheet
              className="w-4 h-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
            <h3 id="import-csv-title" className="text-sm font-semibold">
              Nhập công việc hàng loạt từ CSV
            </h3>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại nhập CSV"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#18181b]/70 p-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                Chọn tệp CSV (UTF-8, tối đa 100 công việc mỗi lần)
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Hỗ trợ cột: title, type, status, priority, storyPoints, dueDate, labels, description.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSample}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111114] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Tải file mẫu
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Chọn tệp CSV
              </button>
            </div>
          </div>

          {fileName && (
            <div className="text-xs text-slate-600 dark:text-zinc-300">
              Tệp đã chọn: <span className="font-mono font-semibold">{fileName}</span>
            </div>
          )}

          {parseResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {parseResult.validRows.length} dòng hợp lệ
                </span>
                {parseResult.errors.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    {parseResult.errors.length} dòng bị bỏ qua do lỗi
                  </span>
                )}
              </div>

              {parseResult.errors.length > 0 && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-500/10 p-3 space-y-1 text-xs text-rose-800 dark:text-rose-200 max-h-32 overflow-y-auto">
                  {parseResult.errors.map((err, idx) => (
                    <div key={idx}>
                      Dòng {err.rowNumber}: {err.message}
                    </div>
                  ))}
                </div>
              )}

              {parseResult.validRows.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-x-auto max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/[0.04] text-[11px] uppercase text-slate-500 dark:text-zinc-400">
                      <tr>
                        <th className="px-3 py-2">Tiêu đề</th>
                        <th className="px-3 py-2">Loại</th>
                        <th className="px-3 py-2">Trạng thái</th>
                        <th className="px-3 py-2">Ưu tiên</th>
                        <th className="px-3 py-2">Điểm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                      {parseResult.validRows.slice(0, 15).map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium max-w-xs truncate">
                            {row.title}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {row.type}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {row.status}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {row.priority}
                          </td>
                          <td className="px-3 py-2 tabular-nums">
                            {row.storyPoints ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={
                importing ||
                !parseResult ||
                parseResult.validRows.length === 0
              }
              onClick={handleConfirmImport}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {importing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Đang nhập…
                </>
              ) : (
                <>
                  Nhập {parseResult?.validRows.length ?? 0} công việc
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
