// ทางเข้าบน Vercel: ไฟล์นี้กลายเป็น URL /api/webhook
// ตรรกะทั้งหมดอยู่ใน src/handler.ts ที่นี่แค่ส่งค่าตั้งค่าจาก Vercel เข้าไป
import { handleWebhook, type Env } from "../src/handler.js";

export function POST(request: Request): Promise<Response> {
  return handleWebhook(request, process.env as Env);
}
