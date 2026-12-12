import { beforeEach, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadRoomContext } from "@/lib/rooms/context";
import { POST } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rooms/context", () => ({ loadRoomContext: vi.fn() }));
vi.mock("@/lib/rooms/session", () => ({
  getPlayerSessionHash: () => "session-hash",
  logSupabaseError: vi.fn(),
}));
vi.mock("@/lib/rooms/realtime", () => ({
  publishRoomVersionAfterResponse: vi.fn(),
}));

const rpc = vi.fn();
const players = Array.from({ length: 7 }, (_, index) => ({
  id: `player-${index}`,
  display_name: `Player ${index}`,
  is_host: index === 0,
  is_bot: false,
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadRoomContext).mockResolvedValue({
    ok: true,
    context: {
      room: { id: "room-id", code: "7KQ2MP", status: "finished" },
      player: { ...players[0], is_ready: true },
      game: {
        id: "old-game",
        phase: "finished",
        ruleset_id: "bad-moon-rising",
        ruleset_version: "1.0.0",
        public_state: {},
        secret_state: {},
        version: 3,
      },
      players,
      commandSeen: false,
    },
  } as never);
  rpc.mockResolvedValue({
    data: [{ game_id: "new-game", game_version: 1, duplicate: false }],
    error: null,
  });
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: players, error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
  vi.mocked(createAdminClient).mockReturnValue({
    from: vi.fn().mockReturnValue(query),
    rpc,
  } as unknown as NonNullable<ReturnType<typeof createAdminClient>>);
});

it("assigns the requested local development role when restarting a game", async () => {
  const response = await POST(
    new Request("http://localhost/api/rooms/7KQ2MP/game/restart", {
      method: "POST",
      body: JSON.stringify({
        commandId: "9239d65d-3cd9-4a9b-aa75-353284890910",
        developmentRoleId: "po",
      }),
    }),
    { params: Promise.resolve({ code: "7KQ2MP" }) },
  );

  expect(response.status, await response.clone().text()).toBe(200);
  const stored = rpc.mock.calls[0][1].p_secret_state;
  expect(stored.players.find(({ id }: { id: string }) => id === "player-0")?.realRole).toBe("po");
});
