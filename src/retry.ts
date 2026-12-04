// ลองทำใหม่อีกครั้งเมื่อพังแบบ "ชั่วคราว" เช่น Gemini คนใช้เยอะ (503) หรือโดนจำกัดความถี่ (429)

/** error ที่จำ HTTP status ไว้ เพื่อให้ตัดสินใจได้ว่าควรลองใหม่ไหม */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * ควรลองใหม่ไหม
 * - 429, 500, 503: ปัญหาฝั่งเซิร์ฟเวอร์ที่มักหายเองในไม่กี่วินาที
 * - TimeoutError: รอนานเกิน ลองอีกรอบอาจเร็วกว่า
 * - 400, 403 ฯลฯ: เราส่งผิดหรือคีย์ผิด ลองกี่รอบก็พังเหมือนเดิม จึงไม่ลองใหม่
 */
export function isRetryable(err: unknown): boolean {
  if (err instanceof HttpError) return [429, 500, 503].includes(err.status);
  return err instanceof Error && err.name === "TimeoutError";
}

/** เรียก fn ถ้าพังแบบชั่วคราว รอสักครู่แล้วลองใหม่ ตามจำนวนครั้งที่กำหนด */
export async function withRetry<T>(fn: () => Promise<T>, retries = 1, delayMs = 500): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      console.warn(`ลองใหม่ครั้งที่ ${attempt + 1}`, err instanceof Error ? err.message : err);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}
