// ตรรกะฝั่ง LINE แยกออกจาก api/webhook.ts เพื่อให้เขียนเทสต์ได้ง่าย
import { validateSignature, type webhook, type messagingApi } from "@line/bot-sdk";

/**
 * เช็กว่า request มาจาก LINE จริง
 * LINE เอา body ทั้งก้อนไปเข้ารหัส HMAC-SHA256 ด้วย Channel secret แล้วส่งผลมาใน header
 * "x-line-signature" เราคำนวณซ้ำฝั่งเรา ถ้าตรงกันแปลว่าไม่มีใครปลอมหรือแก้ข้อความระหว่างทาง
 * สำคัญ: ต้องใช้ body แบบ "ข้อความดิบ" ก่อนแปลงเป็น JSON ไม่งั้นตัวอักษรเพี้ยนนิดเดียวก็ไม่ตรง
 */
export function isFromLine(rawBody: string, signature: string | null, channelSecret: string): boolean {
  if (!signature) return false;
  return validateSignature(rawBody, channelSecret, signature);
}

/**
 * ดึงคำถามที่ต้องตอบออกมาจาก event
 * คืนค่า null ถ้าไม่ต้องตอบ เช่น ลูกค้าส่งสติกเกอร์ หรือกดเพิ่มเพื่อน
 */
export function getQuestion(
  event: webhook.Event,
): { replyToken: string; text: string; userId?: string } | null {
  if (event.type !== "message" || event.message.type !== "text") return null;
  // replyToken ใช้ได้ครั้งเดียว และหมดอายุเร็ว ต้องตอบทันที
  if (!event.replyToken) return null;
  // userId มีเฉพาะแชทตัวต่อตัว (ใช้แสดง "..." ระหว่างรอ ซึ่ง LINE ไม่รองรับในแชทกลุ่ม)
  const userId = event.source?.type === "user" ? event.source.userId : undefined;
  return { replyToken: event.replyToken, text: event.message.text, userId };
}

/** ห่อข้อความเป็นรูปแบบที่ LINE API ต้องการ */
export function textReply(replyToken: string, text: string): messagingApi.ReplyMessageRequest {
  // LINE รับข้อความได้ไม่เกิน 5000 ตัวอักษร
  return { replyToken, messages: [{ type: "text", text: text.slice(0, 5000) }] };
}
