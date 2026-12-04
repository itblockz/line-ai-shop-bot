// จุดที่ LINE ยิงข้อความเข้ามา บน Vercel ไฟล์นี้จะกลายเป็น URL /api/webhook
import { messagingApi, type webhook } from "@line/bot-sdk";
import { buildReply, isFromLine } from "../src/line.js";

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.LINE_CHANNEL_SECRET;
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!secret || !token) {
    console.error("ยังไม่ได้ตั้งค่า LINE_CHANNEL_SECRET / LINE_CHANNEL_ACCESS_TOKEN");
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

  for (const event of body.events) {
    const reply = buildReply(event);
    if (!reply) continue;
    try {
      // 4) ส่งคำตอบกลับไปทาง LINE พร้อม replyToken
      await client.replyMessage(reply);
    } catch (err) {
      // ตอบพลาด 1 ข้อความ ไม่ควรทำให้ event อื่นพังไปด้วย
      console.error("ส่งข้อความตอบกลับไม่สำเร็จ", err);
    }
  }

  // 5) ตอบ 200 ให้ LINE รู้ว่าเรารับแล้ว (ถ้าไม่ตอบ LINE จะถือว่าส่งไม่ถึง)
  return new Response("OK", { status: 200 });
}
