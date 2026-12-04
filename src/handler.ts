// Core of the bot: receives a LINE webhook and replies.
// Host-independent: Vercel (api/webhook.ts) and Cloudflare (src/worker.ts) both call
// handleWebhook with the request and their configuration.
import { messagingApi, type webhook } from "@line/bot-sdk";
import { getQuestion, isFromLine, textReply } from "./line.js";
import { loadShopRows } from "./sheet.js";
import { buildSystemPrompt, HANDOFF_TEXT } from "./prompt.js";
import { askGemini } from "./gemini.js";
import { withRetry } from "./retry.js";

/** Configuration, set as environment variables / secrets on the host. */
export type Env = {
  LINE_CHANNEL_SECRET?: string;
  LINE_CHANNEL_ACCESS_TOKEN?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SHEET_ID?: string;
  SHOP_NAME?: string;
};

/** Answers one question. Falls back to the hand-off message on any error, so customers never get silence. */
async function answer(question: string, env: Env): Promise<string> {
  try {
    const rows = await loadShopRows(env.SHEET_ID!);
    // Retry once on temporary errors: up to 6 s per attempt, about 12 s at most in total.
    return await withRetry(() =>
      askGemini({
        apiKey: env.GEMINI_API_KEY!,
        model: env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        systemPrompt: buildSystemPrompt(env.SHOP_NAME || "ร้านของเรา", rows),
        question,
        timeoutMs: 6000,
      }),
    );
  } catch (err) {
    console.error("AI answer failed", err);
    return HANDOFF_TEXT;
  }
}

/**
 * @param waitUntil When the host provides it (Cloudflare), the bot returns 200 to LINE at once
 *   and answers in the background. LINE gives a webhook 2 seconds; after that it disconnects
 *   and Cloudflare cancels unfinished work. Without it (Vercel), the work finishes first.
 */
export async function handleWebhook(
  request: Request,
  env: Env,
  waitUntil?: (task: Promise<unknown>) => void,
): Promise<Response> {
  const secret = env.LINE_CHANNEL_SECRET;
  const token = env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!secret || !token || !env.GEMINI_API_KEY || !env.SHEET_ID) {
    console.error("Missing environment variables");
    return new Response("Server not configured", { status: 500 });
  }

  // 1) Read the raw body first; the signature is computed over it.
  const rawBody = await request.text();

  // 2) Reject anything that isn't signed by LINE.
  if (!isFromLine(rawBody, request.headers.get("x-line-signature"), secret)) {
    return new Response("Invalid signature", { status: 401 });
  }

  // 3) Answer every event, in the background where possible.
  const body = JSON.parse(rawBody) as webhook.CallbackRequest;
  const client = new messagingApi.MessagingApiClient({ channelAccessToken: token });

  const work = replyAll(body.events, client, env);
  if (waitUntil) waitUntil(work);
  else await work;

  // 4) Acknowledge. LINE counts anything slower than 2 seconds as a failed delivery.
  return new Response("OK", { status: 200 });
}

/** Replies to each event in a webhook (one delivery can hold several messages). */
async function replyAll(
  events: webhook.Event[],
  client: messagingApi.MessagingApiClient,
  env: Env,
): Promise<void> {
  for (const event of events) {
    const q = getQuestion(event);
    if (!q) continue;
    try {
      // Show the typing indicator while the answer is prepared, in parallel with the AI call.
      // It disappears when we reply or after 20 s (must be a multiple of 5, from 5 to 60).
      // If it fails, the bot still replies as usual.
      const loading = q.userId
        ? client
            .showLoadingAnimation({ chatId: q.userId, loadingSeconds: 20 })
            .catch((err) => console.warn("Typing indicator failed", err))
        : Promise.resolve();

      const text = await answer(q.text, env);
      await loading;
      await client.replyMessage(textReply(q.replyToken, text));
    } catch (err) {
      // One failed reply shouldn't stop the others.
      console.error("Reply failed", err);
    }
  }
}
