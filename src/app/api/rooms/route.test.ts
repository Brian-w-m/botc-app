import { beforeEach, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rooms/rate-limit";
import { POST } from "./route";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rooms/rate-limit", () => ({ consumeRateLimit: vi.fn() }));
vi.mock("@/lib/rooms/session", () => ({
  logSupabaseError: vi.fn(),
  createPlayerSession: () => ({
    token: "host-token",
    tokenHash: "host-hash",
    expiresAt: "2027-01-01T00:00:00Z",
  }),
}));

const rpc = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: "room-id", error: null });
  vi.mocked(createAdminClient).mockReturnValue({ rpc } as unknown as NonNullable<ReturnType<typeof createAdminClient>>);
  vi.mocked(consumeRateLimit).mockResolvedValue({ allowed: true, unavailable: false, retryAfterSeconds: 0 });
});

function createRoom(rulesetId?: string) {
  return POST(
    new Request("http://localhost/api/rooms", {
      method: "POST",
      body: JSON.stringify({ hostName: "Host", rulesetId }),
    }),
  );
}

it.each([
  ["bad-moon-rising", "bad-moon-rising"],
  ["madness-brewing", "madness-brewing"],
  [undefined, "trouble-brewing"],
])("persists the selected script atomically with the host seat (%s)", async (requested, stored) => {
  expect((await createRoom(requested)).status).toBe(201);
  expect(rpc).toHaveBeenCalledWith(
    "create_room_with_host",
    expect.objectContaining({
      p_ruleset_id: stored,
      p_host_name: "Host",
    }),
  );
});

it("rejects an unknown script before creating a room", async () => {
  expect((await createRoom("unknown-script")).status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
});
