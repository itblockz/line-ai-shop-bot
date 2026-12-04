// ทางเข้าบน Cloudflare Workers
// ใช้ path เดียวกับ Vercel (/api/webhook) จะได้สลับโฮสต์โดยเปลี่ยนแค่โดเมนใน LINE
import { handleWebhook, type Env } from "./handler.js";

// เอาเฉพาะส่วนที่ใช้จาก ExecutionContext ของ Cloudflare ไม่ต้องลงแพ็กเกจ type ทั้งชุด
type ExecutionContext = { waitUntil(task: Promise<unknown>): void };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== "/api/webhook") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    // ส่ง waitUntil เข้าไป ให้ตอบ LINE ทันทีแล้วค่อยถาม AI เบื้องหลัง (ทำต่อได้อีกถึง 30 วิ)
    // ใช้ arrow function ห่อไว้ เพราะถ้าส่ง ctx.waitUntil ไปตรง ๆ จะเสีย this แล้วพัง
    return handleWebhook(request, env, (task) => ctx.waitUntil(task));
  },
};
