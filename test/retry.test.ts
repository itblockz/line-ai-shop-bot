import { describe, expect, it, vi } from "vitest";
import { HttpError, isRetryable, withRetry } from "../src/retry.js";

describe("isRetryable", () => {
  it("retries when the server is busy (503) or rate limiting (429)", () => {
    expect(isRetryable(new HttpError(503, "busy"))).toBe(true);
    expect(isRetryable(new HttpError(429, "slow down"))).toBe(true);
  });

  it("does not retry a bad request or key", () => {
    expect(isRetryable(new HttpError(400, "bad"))).toBe(false);
    expect(isRetryable(new HttpError(403, "forbidden"))).toBe(false);
  });

  it("retries after a timeout", () => {
    expect(isRetryable(new DOMException("timeout", "TimeoutError"))).toBe(true);
  });
});

describe("withRetry", () => {
  it("succeeds on the second attempt after a temporary error", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new HttpError(503, "busy")).mockResolvedValueOnce("ok");
    await expect(withRetry(fn, 1, 0)).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("does not retry errors that retrying can't fix", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(400, "bad"));
    await expect(withRetry(fn, 1, 0)).rejects.toThrow("bad");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("gives up after the last attempt", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(503, "busy"));
    await expect(withRetry(fn, 1, 0)).rejects.toThrow("busy");
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
