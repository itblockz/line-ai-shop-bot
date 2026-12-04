import { describe, expect, it, vi } from "vitest";
import { HttpError, isRetryable, withRetry } from "../src/retry.js";

describe("isRetryable", () => {
  it("ลองใหม่เมื่อเซิร์ฟเวอร์ยุ่ง (503) หรือโดนจำกัดความถี่ (429)", () => {
    expect(isRetryable(new HttpError(503, "busy"))).toBe(true);
    expect(isRetryable(new HttpError(429, "slow down"))).toBe(true);
  });

  it("ไม่ลองใหม่เมื่อคีย์ผิดหรือส่งข้อมูลผิด", () => {
    expect(isRetryable(new HttpError(400, "bad"))).toBe(false);
    expect(isRetryable(new HttpError(403, "forbidden"))).toBe(false);
  });

  it("ลองใหม่เมื่อรอนานเกินเวลา", () => {
    expect(isRetryable(new DOMException("timeout", "TimeoutError"))).toBe(true);
  });
});

describe("withRetry", () => {
  it("รอบแรกพังแบบชั่วคราว รอบสองสำเร็จ", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new HttpError(503, "busy")).mockResolvedValueOnce("ok");
    await expect(withRetry(fn, 1, 0)).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("error ที่ลองใหม่ไม่ช่วย จะไม่ลองซ้ำ", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(400, "bad"));
    await expect(withRetry(fn, 1, 0)).rejects.toThrow("bad");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("ลองครบแล้วยังพัง ก็ยอมแพ้", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(503, "busy"));
    await expect(withRetry(fn, 1, 0)).rejects.toThrow("busy");
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
