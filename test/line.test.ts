import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { webhook } from "@line/bot-sdk";
import { getQuestion, isFromLine, textReply } from "../src/line.js";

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

describe("getQuestion", () => {
  it("ดึงคำถามจากข้อความตัวอักษร", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      source: { type: "user", userId: "U123" },
      message: { type: "text", id: "1", text: "มีลาเต้ไหม" },
    } as unknown as webhook.Event;
    expect(getQuestion(event)).toEqual({ replyToken: "abc", text: "มีลาเต้ไหม", userId: "U123" });
  });

  it("แชทกลุ่มไม่มี userId จึงไม่แสดง ...", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      source: { type: "group", groupId: "G1", userId: "U123" },
      message: { type: "text", id: "1", text: "มีลาเต้ไหม" },
    } as unknown as webhook.Event;
    expect(getQuestion(event)?.userId).toBeUndefined();
  });

  it("ไม่ตอบสติกเกอร์", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      message: { type: "sticker", id: "1", packageId: "1", stickerId: "1" },
    } as unknown as webhook.Event;
    expect(getQuestion(event)).toBeNull();
  });
});

describe("textReply", () => {
  it("ตัดข้อความที่ยาวเกินลิมิตของ LINE", () => {
    const reply = textReply("abc", "ก".repeat(6000));
    expect((reply.messages[0] as { text: string }).text).toHaveLength(5000);
  });
});
