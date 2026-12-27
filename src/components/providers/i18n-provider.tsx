"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { enDictionary, type Locale, type TranslationDictionary } from "@/lib/i18n/dictionaries/en";
import { viDictionary } from "@/lib/i18n/dictionaries/vi";

export const LOCALE_COOKIE_NAME = "lineflow_locale";
const LOCALE_STORAGE_KEY = "lineflow_locale";

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslationDictionary;
  formatDate: (iso: string | Date | null | undefined) => string;
  formatDateTime: (iso: string | Date | null | undefined) => string;
  getPriorityLabel: (priority: string) => string;
  getStatusLabel: (statusId: string, fallbackName?: string) => string;
  getIssueTypeLabel: (typeId: string, fallbackName?: string) => string;
  getSprintStatusLabel: (status: string) => string;
  getTaskLinkLabel: (type: string, inverse?: boolean) => string;
  getRoleLabel: (role: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  t: enDictionary,
  formatDate: () => "",
  formatDateTime: () => "",
  getPriorityLabel: (p) => p,
  getStatusLabel: (s, fb) => fb ?? s,
  getIssueTypeLabel: (it, fb) => fb ?? it,
  getSprintStatusLabel: (s) => s,
  getTaskLinkLabel: (l) => l,
  getRoleLabel: (r) => r,
});

// Provider quản lý ngôn ngữ toàn app (mặc định English, đồng bộ Cookie + localStorage, 0 Hydration Mismatch)
export function I18nProvider({
  initialLocale = "en",
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // Đồng bộ ngôn ngữ đã lưu từ localStorage sau khi mount để không làm hỏng static prerender
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === "vi" || saved === "en") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Bỏ qua nếu bị chặn storage
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
      document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage/cookie
    }
  }, []);

  const dict = locale === "vi" ? viDictionary : enDictionary;

  const formatDate = useCallback(
    (iso: string | Date | null | undefined) => {
      if (!iso) return "";
      const d = typeof iso === "string" ? new Date(iso) : iso;
      if (Number.isNaN(d.getTime())) return "";
      return d.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
        day: "2-digit",
        month: "short",
      });
    },
    [locale]
  );

  const formatDateTime = useCallback(
    (iso: string | Date | null | undefined) => {
      if (!iso) return "";
      const d = typeof iso === "string" ? new Date(iso) : iso;
      if (Number.isNaN(d.getTime())) return "";
      return d.toLocaleString(locale === "vi" ? "vi-VN" : "en-US", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    },
    [locale]
  );

  const getPriorityLabel = useCallback(
    (priority: string) => {
      const map = dict.enums.priority as Record<string, string>;
      return map[priority] ?? priority;
    },
    [dict]
  );

  const getStatusLabel = useCallback(
    (statusId: string, fallbackName?: string) => {
      const map = dict.enums.status as Record<string, string>;
      // Ưu tiên dịch các trạng thái mặc định; trạng thái custom do người dùng đặt giữ nguyên tên
      if (map[statusId] && (!fallbackName || fallbackName === "Backlog" || fallbackName === "Cần làm" || fallbackName === "To Do" || fallbackName === "Đang làm" || fallbackName === "In Progress" || fallbackName === "Hoàn thành" || fallbackName === "Done")) {
        return map[statusId];
      }
      return fallbackName ?? map[statusId] ?? statusId;
    },
    [dict]
  );

  const getIssueTypeLabel = useCallback(
    (typeId: string, fallbackName?: string) => {
      const map = dict.enums.issueType as Record<string, string>;
      if (map[typeId] && (!fallbackName || fallbackName === "Epic" || fallbackName === "Story" || fallbackName === "Task" || fallbackName === "Bug" || fallbackName === "Lỗi (Bug)")) {
        return map[typeId];
      }
      return fallbackName ?? map[typeId] ?? typeId;
    },
    [dict]
  );

  const getSprintStatusLabel = useCallback(
    (status: string) => {
      const map = dict.enums.sprintStatus as Record<string, string>;
      return map[status] ?? status;
    },
    [dict]
  );

  const getTaskLinkLabel = useCallback(
    (type: string, inverse = false) => {
      const map = dict.enums.taskLink as Record<string, string>;
      return map[inverse ? `${type}_INVERSE` : type] ?? type;
    },
    [dict]
  );

  const getRoleLabel = useCallback(
    (role: string) => {
      const map = dict.enums.roles as Record<string, string>;
      return map[role] ?? role;
    },
    [dict]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: dict,
      formatDate,
      formatDateTime,
      getPriorityLabel,
      getStatusLabel,
      getIssueTypeLabel,
      getSprintStatusLabel,
      getTaskLinkLabel,
      getRoleLabel,
    }),
    [
      locale,
      setLocale,
      dict,
      formatDate,
      formatDateTime,
      getPriorityLabel,
      getStatusLabel,
      getIssueTypeLabel,
      getSprintStatusLabel,
      getTaskLinkLabel,
      getRoleLabel,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
