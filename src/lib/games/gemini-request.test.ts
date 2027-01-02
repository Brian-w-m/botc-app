import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { fetchGeminiWithRetry } from "@/lib/games/gemini-request";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("retries transient provider errors five times with exponential jitter", async () => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response("ok", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  const result = fetchGeminiWithRetry("https://gemini.test", {}, 20_000);
  await vi.runAllTimersAsync();

  await expect(result).resolves.toMatchObject({ status: 200 });
  expect(fetchMock).toHaveBeenCalledTimes(6);
});

it("retries network failures and then returns the successful response", async () => {
  vi.useFakeTimers();
  const fetchMock = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("network unavailable"))
    .mockResolvedValueOnce(new Response("ok", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  const result = fetchGeminiWithRetry("https://gemini.test", {}, 20_000);
  await vi.runAllTimersAsync();

  await expect(result).resolves.toMatchObject({ status: 200 });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
