// Cloudflare Workers entry point.
// Uses the same path as Vercel (/api/webhook), so switching hosts only changes the domain in LINE.
import { handleWebhook, type Env } from "./handler.js";

// The one part of Cloudflare's ExecutionContext we use, instead of pulling in the full type package.
type ExecutionContext = { waitUntil(task: Promise<unknown>): void };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== "/api/webhook") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    // Pass waitUntil so the reply can finish after we acknowledge LINE (up to 30 s).
    // Wrapped in an arrow function: passing ctx.waitUntil directly loses `this` and throws.
    return handleWebhook(request, env, (task) => ctx.waitUntil(task));
  },
};
