// หัวใจของบอท: รับ request จาก LINE แล้วตอบกลับ
// ไฟล์นี้ไม่ผูกกับโฮสต์ไหน ใช้ร่วมกันได้ทั้ง Vercel (api/webhook.ts) และ Cloudflare (src/worker.ts)
// แต่ละโฮสต์แค่ส่ง request กับค่าตั้งค่า (env) เข้ามา
import { messagingApi, type webhook } from "@line/bot-sdk";
import { getQuestion, isFromLine, textReply } from "./line.js";
import { loadShopRows } from "./sheet.js";
import { buildSystemPrompt, HANDOFF_TEXT } from "./prompt.js";
import { askGemini } from "./gemini.js";
import { withRetry } from "./retry.js";

/** ค่าตั้งค่าทั้งหมดที่บอทต้องใช้ (ตั้งใน Vercel หรือ Cloudflare) */
export type Env = {
  LINE_CHANNEL_SECRET?: string;
  LINE_CHANNEL_ACCESS_TOKEN?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SHEET_ID?: string;
  SHOP_NAME?: string;
};

/** หาคำตอบให้ 1 คำถาม ถ้าขั้นไหนพัง ให้ตอบข้อความส่งต่อแอดมินแทน ลูกค้าจะไม่เจอความเงียบ */
async function answer(question: string, env: Env): Promise<string> {
  try {
    const rows = await loadShopRows(env.SHEET_ID!);
    // ถ้า Gemini พังชั่วคราว ลองใหม่อีก 1 ครั้ง (รอบละไม่เกิน 6 วิ รวมแล้วลูกค้ารอไม่เกินราว 12 วิ)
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
    console.error("ตอบด้วย AI ไม่สำเร็จ", err);
    return HANDOFF_TEXT;
  }
}

/**
 * @param waitUntil ถ้าโฮสต์รองรับ (Cloudflare) จะตอบ 200 ให้ LINE ทันที แล้วค่อยถาม AI เบื้องหลัง
 *   เพราะ LINE ให้เวลาตอบแค่ 2 วินาที ถ้าเกิน LINE จะตัดการเชื่อมต่อ และ Cloudflare จะยกเลิกงานที่ค้างอยู่
 *   ถ้าไม่ส่งมา (Vercel) จะทำงานให้เสร็จก่อนแล้วค่อยตอบ 200 แบบเดิม
 */
export async function handleWebhook(
  request: Request,
  env: Env,
  waitUntil?: (task: Promise<unknown>) => void,
): Promise<Response> {
  const secret = env.LINE_CHANNEL_SECRET;
  const token = env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!secret || !token || !env.GEMINI_API_KEY || !env.SHEET_ID) {
    console.error("ตั้งค่า environment variables ไม่ครบ");
    return new Response("Server not configured", { status: 500 });
  }

  // 1) อ่าน body เป็นข้อความดิบก่อน เพื่อใช้ตรวจ signature
  const rawBody = await request.text();

  // 2) ตรวจว่ามาจาก LINE จริง ถ้าไม่ใช่ ปฏิเสธทันที
  if (!isFromLine(rawBody, request.headers.get("x-line-signature"), secret)) {
    return new Response("Invalid signature", { status: 401 });
  }

  // 3) LINE อาจส่งหลาย event มาในครั้งเดียว เลยต้องวนทีละตัว
  const body = JSON.parse(rawBody) as webhook.CallbackRequest;
  const client = new messagingApi.MessagingApiClient({ channelAccessToken: token });

  const work = replyAll(body.events, client, env);
  if (waitUntil) waitUntil(work);
  else await work;

  // 5) ตอบ 200 ให้ LINE รู้ว่าเรารับแล้ว (ถ้าไม่ตอบภายใน 2 วิ LINE จะถือว่าส่งไม่ถึง)
  return new Response("OK", { status: 200 });
}

/** ตอบทุก event ที่ LINE ส่งมา (อาจมีหลายข้อความในครั้งเดียว) */
async function replyAll(
  events: webhook.Event[],
  client: messagingApi.MessagingApiClient,
  env: Env,
): Promise<void> {
  for (const event of events) {
    const q = getQuestion(event);
    if (!q) continue;
    try {
      // แสดง "..." ให้ลูกค้ารู้ว่าบอทกำลังพิมพ์ ทำไปพร้อมกับถาม AI ไม่ต้องรอกัน
      // จะหายไปเองเมื่อเราตอบ หรือครบ 20 วิ (ต้องเป็นเลขคูณ 5 ระหว่าง 5-60)
      // ถ้าสั่งไม่สำเร็จก็ไม่เป็นไร บอทยังตอบได้ตามปกติ
      const loading = q.userId
        ? client
            .showLoadingAnimation({ chatId: q.userId, loadingSeconds: 20 })
            .catch((err) => console.warn("แสดง ... ไม่สำเร็จ", err))
        : Promise.resolve();

      // 4) ถาม AI แล้วส่งคำตอบกลับไปทาง LINE พร้อม replyToken
      const text = await answer(q.text, env);
      await loading;
      await client.replyMessage(textReply(q.replyToken, text));
    } catch (err) {
      // ตอบพลาด 1 ข้อความ ไม่ควรทำให้ event อื่นพังไปด้วย
      console.error("ส่งข้อความตอบกลับไม่สำเร็จ", err);
    }
  }
}
