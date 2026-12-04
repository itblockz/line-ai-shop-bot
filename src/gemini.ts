// Calls the Gemini API over plain HTTP (no SDK, so the request shape is visible).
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
        // Minimal thinking is fastest and enough for shop questions.
        // Temperature stays at its default, as Google recommends for Gemini 3 models.
        thinkingConfig: { thinkingLevel: "minimal" },
        maxOutputTokens: 300,
      },
    }),
    // Give up rather than keep the customer waiting.
    signal: AbortSignal.timeout(opts.timeoutMs),
  });

  if (!res.ok) throw new HttpError(res.status, `Gemini returned HTTP ${res.status}: ${await res.text()}`);

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini returned no text");
  return text;
}
