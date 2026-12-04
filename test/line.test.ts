import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { webhook } from "@line/bot-sdk";
import { buildReply, isFromLine } from "../src/line.js";

const SECRET = "test-secret";
// สร้าง signature แบบเดียวกับที่ LINE ทำ
const sign = (body: string) => createHmac("sha256", SECRET).update(body).digest("base64");

describe("isFromLine", () => {
  const body = JSON.stringify({ events: [] });

  it("ยอมรับ signature ที่ถูกต้อง", () => {
    expect(isFromLine(body, sign(body), SECRET)).toBe(true);
  });

  it("ปฏิเสธเมื่อ body ถูกแก้ระหว่างทาง", () => {
    expect(isFromLine(body + " ", sign(body), SECRET)).toBe(false);
  });

  it("ปฏิเสธเมื่อไม่มี signature", () => {
    expect(isFromLine(body, null, SECRET)).toBe(false);
  });
});

describe("buildReply", () => {
  it("ตอบข้อความเดิมกลับไป", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      message: { type: "text", id: "1", text: "มีลาเต้ไหม" },
    } as unknown as webhook.Event;
    expect(buildReply(event)).toEqual({
      replyToken: "abc",
      messages: [{ type: "text", text: "มีลาเต้ไหม" }],
    });
  });

  it("ไม่ตอบสติกเกอร์", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      message: { type: "sticker", id: "1", packageId: "1", stickerId: "1" },
    } as unknown as webhook.Event;
    expect(buildReply(event)).toBeNull();
  });
});
