// เรียก Gemini API ผ่าน HTTP ตรง ๆ (ไม่ใช้ SDK จะได้เห็นว่า request หน้าตาเป็นยังไง)
import { HttpError } from "./retry.js";

type AskOptions = {
  apiKey: string;
  model: string;
  systemPrompt: string;
  question: string;
  timeoutMs: number;
};

export async function askGemini(opts: AskOptions): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${opts.model}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": opts.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: opts.question }] }],
      generationConfig: {
        // คิดน้อยที่สุด = ตอบเร็วที่สุด พอสำหรับคำถามหน้าร้าน
        // ไม่ปรับ temperature เพราะ Google แนะนำให้ใช้ค่าเริ่มต้นกับ Gemini 3
        thinkingConfig: { thinkingLevel: "minimal" },
        maxOutputTokens: 300,
      },
    }),
    // ถ้าเกินเวลา ยกเลิกเลย ดีกว่าให้ replyToken หมดอายุ
    signal: AbortSignal.timeout(opts.timeoutMs),
  });

  if (!res.ok) throw new HttpError(res.status, `Gemini ตอบ error HTTP ${res.status}: ${await res.text()}`);

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini ไม่ได้ส่งข้อความกลับมา");
  return text;
}
