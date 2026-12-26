import { afterEach, describe, expect, it } from "vitest";
import { getCloudinaryConfig, parseCloudinaryUrl } from "../cloudinary";

describe("Cloudinary config seam (parseCloudinaryUrl & getCloudinaryConfig)", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("phân tích đúng chuỗi CLOUDINARY_URL hợp lệ", () => {
    const parsed = parseCloudinaryUrl(
      "cloudinary://123456789012345:my_secret-key@mycloud"
    );

    expect(parsed).toEqual({
      cloudName: "mycloud",
      apiKey: "123456789012345",
      apiSecret: "my_secret-key",
    });
  });

  it("trả về null khi CLOUDINARY_URL sai định dạng hoặc thiếu thành phần", () => {
    expect(parseCloudinaryUrl("https://example.com")).toBeNull();
    expect(parseCloudinaryUrl("cloudinary://onlykey@mycloud")).toBeNull();
    expect(parseCloudinaryUrl("")).toBeNull();
    expect(parseCloudinaryUrl(undefined)).toBeNull();
  });

  it("ưu tiên 3 biến môi trường rời khi cấu hình đầy đủ", () => {
    process.env.CLOUDINARY_CLOUD_NAME = "cloud-separate";
    process.env.CLOUDINARY_API_KEY = "111222333";
    process.env.CLOUDINARY_API_SECRET = "secret-separate";
    process.env.CLOUDINARY_URL = "cloudinary://999:urlsecret@cloud-url";

    expect(getCloudinaryConfig()).toEqual({
      cloudName: "cloud-separate",
      apiKey: "111222333",
      apiSecret: "secret-separate",
    });
  });

  it("tự động fallback đọc từ CLOUDINARY_URL nếu thiếu biến rời", () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    process.env.CLOUDINARY_URL = "cloudinary://689617963476322:demo_secret@dblkv5veh";

    expect(getCloudinaryConfig()).toEqual({
      cloudName: "dblkv5veh",
      apiKey: "689617963476322",
      apiSecret: "demo_secret",
    });
  });

  it("trả về null khi không có biến môi trường Cloudinary nào hợp lệ", () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    delete process.env.CLOUDINARY_URL;

    expect(getCloudinaryConfig()).toBeNull();
  });
});
