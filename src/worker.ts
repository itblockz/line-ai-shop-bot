// ทางเข้าบน Cloudflare Workers
// ใช้ path เดียวกับ Vercel (/api/webhook) จะได้สลับโฮสต์โดยเปลี่ยนแค่โดเมนใน LINE
import { handleWebhook, type Env } from "./handler.js";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== "/api/webhook") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    return handleWebhook(request, env);
  },
};
