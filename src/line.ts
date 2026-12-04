// ตรรกะหลักของบอท แยกออกจาก api/webhook.ts เพื่อให้เขียนเทสต์ได้ง่าย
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
 * ตัดสินใจว่าจะตอบ event นี้ว่าอะไร (ขั้น 1: ตอบข้อความเดิมกลับไป)
 * คืนค่า null ถ้าไม่ต้องตอบ เช่น ลูกค้าส่งสติกเกอร์ หรือกดเพิ่มเพื่อน
 * แยกเป็นฟังก์ชันล้วน ๆ (ไม่เรียก API) จะได้เทสต์ได้โดยไม่ต้องต่อ LINE จริง
 */
export function buildReply(event: webhook.Event): messagingApi.ReplyMessageRequest | null {
  if (event.type !== "message" || event.message.type !== "text") return null;
  // replyToken ใช้ได้ครั้งเดียว และหมดอายุเร็ว ต้องตอบทันที
  if (!event.replyToken) return null;

  return {
    replyToken: event.replyToken,
    messages: [{ type: "text", text: event.message.text }],
  };
}
