// Vercel entry point: this file is served at /api/webhook.
// All logic lives in src/handler.ts; this only passes Vercel's environment in.
import { handleWebhook, type Env } from "../src/handler.js";

export function POST(request: Request): Promise<Response> {
  return handleWebhook(request, process.env as Env);
}
