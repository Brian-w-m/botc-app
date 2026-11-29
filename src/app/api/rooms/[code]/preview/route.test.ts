import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { GET } from "./route";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rooms/session", () => ({ logSupabaseError: vi.fn() }));

describe("public room preview", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns only public table details", async () => {
    const roomQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: "room-id", status: "in_progress", host_display_name: "Private host" },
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
      script: "Trouble Brewing",
      hostName: "Private host",
      playerCount: 8,
      status: "in_progress",
    });
    expect(roomQuery.select).toHaveBeenCalledWith("id, status, host_display_name");
  });
});
