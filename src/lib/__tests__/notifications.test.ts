import { describe, expect, it } from "vitest";
import { buildNotificationEvents } from "../notifications";

describe("Kiểm thử buildNotificationEvents (Seam 3)", () => {
  it("không gửi thông báo cho chính người thực hiện hành động", () => {
    const events = buildNotificationEvents({
      type: "TASK_STATUS_CHANGED",
      actorId: "u_actor",
      recipientIds: ["u_actor", "u_other"],
      title: "LF-1 đổi trạng thái",
      message: "Công việc đã chuyển sang Hoàn thành",
      taskId: "t_1",
      link: "/?project=p_1&task=t_1",
    });

    expect(events).toHaveLength(1);
    expect(events[0].userId).toBe("u_other");
    expect(events[0].type).toBe("TASK_STATUS_CHANGED");
  });

  it("loại bỏ trùng lặp người nhận và bỏ qua ID rỗng/null", () => {
    const events = buildNotificationEvents({
      type: "MENTIONED",
      actorId: "u_actor",
      recipientIds: ["u_1", "u_1", null, undefined, "", "u_2", "u_actor"],
      title: "Bạn được nhắc tới",
      message: "Vui lòng kiểm tra LF-9",
      taskId: "t_9",
    });

    expect(events.map((e) => e.userId)).toEqual(["u_1", "u_2"]);
  });

  it("hỗ trợ đúng loại TASK_BLOCKED với link và taskId đầy đủ", () => {
    const events = buildNotificationEvents({
      type: "TASK_BLOCKED",
      actorId: "u_admin",
      recipientIds: ["u_dev"],
      title: "LF-5 đang bị chặn",
      message: "LF-5 bị chặn bởi LF-2",
      taskId: "t_5",
      link: "/?project=p_1&task=t_5",
    });

    expect(events).toEqual([
      {
        userId: "u_dev",
        type: "TASK_BLOCKED",
        title: "LF-5 đang bị chặn",
        message: "LF-5 bị chặn bởi LF-2",
        taskId: "t_5",
        link: "/?project=p_1&task=t_5",
      },
    ]);
  });
});
