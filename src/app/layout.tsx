import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { I18nProvider } from "@/components/providers/i18n-provider";
import "./globals.css";

// Font chính Inter tối ưu cho giao diện mật độ cao (Compact Pro) hỗ trợ đầy đủ tiếng Việt
const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Font đơn cách JetBrains Mono dành cho mã Task Key, phím tắt và số liệu thẳng hàng
const jetBrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "LineFlow AI — Smart Project Management",
  description:
    "Modern Linear-style project management platform with AI Copilot, RBAC Pro, custom workflows, and bilingual EN/VI support.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

// Script nhỏ chạy sớm trước khi trình duyệt vẽ để áp dụng Dark Mode nếu người dùng đã chọn trước đó (mặc định là Light)
const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem("lineflow-theme")==="dark"){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetBrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans flex flex-col">
        <I18nProvider initialLocale="en">
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
