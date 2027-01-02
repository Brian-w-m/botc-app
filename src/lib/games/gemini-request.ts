import "server-only";

const maxRetries = 5;

/** Retries transient Gemini failures with exponential backoff and full jitter. */
export async function fetchGeminiWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const retryable =
        response.status === 408 ||
        response.status === 429 ||
        response.status >= 500;
      if (!retryable || attempt === maxRetries) return response;
      console.warn(
        `Gemini returned HTTP ${response.status}; retry ${attempt + 1}/${maxRetries}.`,
      );
      await response.body?.cancel().catch(() => undefined);
    } catch (error) {
      if (attempt === maxRetries) throw error;
      console.warn(
        `Gemini request failed; retry ${attempt + 1}/${maxRetries}.`,
      );
    }

    const backoffMs = Math.min(10_000, 1_000 * 2 ** attempt);
    await new Promise((resolve) =>
      setTimeout(resolve, Math.floor(Math.random() * backoffMs)),
    );
  }

  throw new Error("Gemini request failed before a response was received.");
}
