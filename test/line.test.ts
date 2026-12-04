import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { webhook } from "@line/bot-sdk";
import { getQuestion, isFromLine, textReply } from "../src/line.js";

const SECRET = "test-secret";
// Sign the same way LINE does
const sign = (body: string) => createHmac("sha256", SECRET).update(body).digest("base64");

describe("isFromLine", () => {
  const body = JSON.stringify({ events: [] });

  it("accepts a valid signature", () => {
    expect(isFromLine(body, sign(body), SECRET)).toBe(true);
  });

  it("rejects a body that was changed in transit", () => {
    expect(isFromLine(body + " ", sign(body), SECRET)).toBe(false);
  });

  it("rejects a missing signature", () => {
    expect(isFromLine(body, null, SECRET)).toBe(false);
  });
});

describe("getQuestion", () => {
  it("extracts the question from a text message", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      source: { type: "user", userId: "U123" },
      message: { type: "text", id: "1", text: "มีลาเต้ไหม" },
    } as unknown as webhook.Event;
    expect(getQuestion(event)).toEqual({ replyToken: "abc", text: "มีลาเต้ไหม", userId: "U123" });
  });

  it("gives no userId in group chats, so no typing indicator", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      source: { type: "group", groupId: "G1", userId: "U123" },
      message: { type: "text", id: "1", text: "มีลาเต้ไหม" },
    } as unknown as webhook.Event;
    expect(getQuestion(event)?.userId).toBeUndefined();
  });

  it("ignores stickers", () => {
    const event = {
      type: "message",
      replyToken: "abc",
      message: { type: "sticker", id: "1", packageId: "1", stickerId: "1" },
    } as unknown as webhook.Event;
    expect(getQuestion(event)).toBeNull();
  });
});

describe("textReply", () => {
  it("truncates text to LINE's limit", () => {
    const reply = textReply("abc", "ก".repeat(6000));
    expect((reply.messages[0] as { text: string }).text).toHaveLength(5000);
  });
});
