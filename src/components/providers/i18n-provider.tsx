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
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  t: enDictionary,
  formatDate: () => "",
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

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: locale === "vi" ? viDictionary : enDictionary,
      formatDate,
    }),
    [locale, setLocale, formatDate]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
