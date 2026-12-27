import type { Metadata } from "next";
import { GuideClient } from "@/components/guide/guide-client";

export const metadata: Metadata = {
  title: "Hướng dẫn sử dụng — LineFlow AI",
  description:
    "Tài liệu hướng dẫn sử dụng chi tiết từ A–Z cho hệ thống quản lý dự án LineFlow AI: Workspace, RBAC 5 cấp, Custom Statuses, 8 chế độ xem, Task Detail Pro và AI Copilot.",
};

// Trang Hướng dẫn sử dụng công khai (không yêu cầu đăng nhập, tự đồng bộ EN/VI & Light/Dark)
export default function GuidePage() {
  return <GuideClient />;
}
