import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rooms/rate-limit";
import { GET } from "./route";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rooms/session", () => ({ logSupabaseError: vi.fn() }));
vi.mock("@/lib/rooms/rate-limit", () => ({ consumeRateLimit: vi.fn() }));

describe("public room preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(consumeRateLimit).mockResolvedValue({
      allowed: true,
      unavailable: false,
      retryAfterSeconds: 0,
    });
  });

  it.each([
    ["trouble-brewing", "Trouble Brewing"],
    ["bad-moon-rising", "Bad Moon Rising"],
  ])("returns only public details for %s", async (rulesetId, script) => {
    const roomQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: "room-id", status: "in_progress", host_display_name: "Private host", ruleset_id: rulesetId },
        error: null,
      }),
    };
    const playersQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      gt: vi.fn().mockResolvedValue({ count: 8, error: null }),
    };
    vi.mocked(createAdminClient).mockReturnValue({
      from: vi.fn().mockReturnValueOnce(roomQuery).mockReturnValueOnce(playersQuery),
    } as unknown as NonNullable<ReturnType<typeof createAdminClient>>);

    const response = await GET(new Request("http://localhost/api/rooms/7KQ2MP/preview"), {
      params: Promise.resolve({ code: "7KQ2MP" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      script,
      hostName: "Private host",
      playerCount: 8,
      status: "in_progress",
    });
    expect(roomQuery.select).toHaveBeenCalledWith("id, status, host_display_name, ruleset_id");
    expect(consumeRateLimit).toHaveBeenCalledWith(expect.any(Request), expect.anything(), "room-preview", 30, 600);
  });

  it("does not reveal room details after the lookup limit", async () => {
    vi.mocked(consumeRateLimit).mockResolvedValue({
      allowed: false,
      unavailable: false,
      retryAfterSeconds: 42,
    });
    const from = vi.fn();
    vi.mocked(createAdminClient).mockReturnValue({ from } as unknown as NonNullable<
      ReturnType<typeof createAdminClient>
    >);

    const response = await GET(new Request("http://localhost/api/rooms/7KQ2MP/preview"), {
      params: Promise.resolve({ code: "7KQ2MP" }),
    });

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(from).not.toHaveBeenCalled();
  });
});
