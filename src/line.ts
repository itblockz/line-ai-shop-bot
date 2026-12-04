// LINE-specific helpers, kept as pure functions so they are easy to test.
import { validateSignature, type webhook, type messagingApi } from "@line/bot-sdk";

/**
 * Checks that a request really comes from LINE.
 * LINE signs the raw request body with HMAC-SHA256 using the channel secret and sends the
 * result in the "x-line-signature" header. We compute it again and compare.
 * The raw body must be used: re-serialized JSON can differ by a single byte and fail the check.
 */
export function isFromLine(rawBody: string, signature: string | null, channelSecret: string): boolean {
  if (!signature) return false;
  return validateSignature(rawBody, channelSecret, signature);
}

/**
 * Extracts the question to answer from a webhook event.
 * Returns null for events the bot ignores, such as stickers or follow events.
 */
export function getQuestion(
  event: webhook.Event,
): { replyToken: string; text: string; userId?: string } | null {
  if (event.type !== "message" || event.message.type !== "text") return null;
  // A reply token can be used once and expires quickly.
  if (!event.replyToken) return null;
  // Only one-to-one chats get a userId for the typing indicator;
  // LINE does not support the indicator in group chats.
  const userId = event.source?.type === "user" ? event.source.userId : undefined;
  return { replyToken: event.replyToken, text: event.message.text, userId };
}

/** Wraps text in the shape the LINE reply API expects. */
export function textReply(replyToken: string, text: string): messagingApi.ReplyMessageRequest {
  // LINE text messages are limited to 5,000 characters.
  return { replyToken, messages: [{ type: "text", text: text.slice(0, 5000) }] };
}
