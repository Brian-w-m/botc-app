import "server-only";

/** Retries a Gemini request once when the provider responds with HTTP 503. */
export async function fetchGeminiWith503Retry(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status !== 503 || attempt === 1) return response;

    console.warn("Gemini returned HTTP 503; retrying once.");
    await new Promise((resolve) =>
      setTimeout(resolve, 500 + Math.floor(Math.random() * 500)),
    );
  }

  throw new Error("Gemini request failed before a response was received.");
}
