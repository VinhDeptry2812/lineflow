import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LineFlow AI — Hệ thống Quản lý Dự án Thông minh",
  description:
    "Nền tảng quản lý dự án & công việc phong cách Linear tích hợp AI chia nhỏ task và phân quyền RBAC.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#050b0a" },
    { media: "(prefers-color-scheme: light)", color: "#f3f9f7" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
