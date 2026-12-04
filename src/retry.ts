// Retries an operation when it fails for a temporary reason, such as the AI provider
// being overloaded (503) or rate limiting (429).

/** An error that keeps the HTTP status, so we can decide whether retrying makes sense. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Whether an error is worth retrying:
 * - 429, 500, 503: server-side problems that usually clear within seconds
 * - TimeoutError: a second attempt may be faster
 * - 400, 403, etc.: a bad request or key fails the same way every time, so no retry
 */
export function isRetryable(err: unknown): boolean {
  if (err instanceof HttpError) return [429, 500, 503].includes(err.status);
  return err instanceof Error && err.name === "TimeoutError";
}

/** Runs fn, retrying after a short delay when it fails with a temporary error. */
export async function withRetry<T>(fn: () => Promise<T>, retries = 1, delayMs = 500): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      console.warn(`Retry ${attempt + 1}`, err instanceof Error ? err.message : err);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}
