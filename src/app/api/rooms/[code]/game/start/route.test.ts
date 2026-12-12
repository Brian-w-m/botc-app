import { beforeEach, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadRoomContext } from "@/lib/rooms/context";
import { selectTroubleBrewingLineup } from "@/lib/games/storyteller-setup";
import { badMoonRisingRoles } from "@/lib/games/bad-moon-rising";
import { POST } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rooms/context", () => ({ loadRoomContext: vi.fn() }));
vi.mock("@/lib/rooms/session", () => ({
  getPlayerSessionHash: () => "session-hash",
  logSupabaseError: vi.fn(),
}));
vi.mock("@/lib/rooms/realtime", () => ({ publishRoomVersionAfterResponse: vi.fn() }));
vi.mock("@/lib/games/storyteller-setup", () => ({
  extractRecentTroubleBrewingLineups: vi.fn(() => []),
  selectTroubleBrewingLineup: vi.fn(),
}));
vi.mock("@/lib/games/storyteller-decisions", () => ({ chooseStorytellerSetupDecisions: vi.fn() }));

const rpc = vi.fn();
function mockRoom(count: number) {
  const players = Array.from({ length: count }, (_, index) => ({
    id: `player-${index}`,
    display_name: `Player ${index}`,
    is_host: index === 0,
    is_bot: index !== 0,
  }));
  vi.mocked(loadRoomContext).mockResolvedValue({
    ok: true,
    context: {
      room: { id: "room-id", code: "7KQ2MP", status: "lobby", ruleset_id: "bad-moon-rising" },
      player: { ...players[0], is_ready: true },
      game: null,
      players,
      commandSeen: false,
    },
  });
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    order: vi.fn(),
    limit: vi.fn().mockResolvedValue({ data: players, error: null }),
  };
  query.order.mockImplementation((column: string) =>
    column === "game_number" ? query : Promise.resolve({ data: players, error: null }),
  );
  vi.mocked(createAdminClient).mockReturnValue({
    from: vi.fn().mockReturnValue(query),
    rpc,
  } as unknown as NonNullable<ReturnType<typeof createAdminClient>>);
}

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: [{ game_id: "game-id", game_version: 1, duplicate: false }], error: null });
});

function startRoom(rulesetId?: string, developmentRoleId?: string) {
  return POST(
    new Request("http://localhost/api/rooms/7KQ2MP/game/start", {
      method: "POST",
      body: JSON.stringify({
        commandId: "9239d65d-3cd9-4a9b-aa75-353284890910",
        ...(rulesetId ? { rulesetId } : {}),
        ...(developmentRoleId ? { developmentRoleId } : {}),
      }),
    }),
    { params: Promise.resolve({ code: "7KQ2MP" }) },
  );
}

it("uses the stored script when the lobby has no new selection", async () => {
  mockRoom(7);
  expect((await startRoom()).status).toBe(201);
  expect(selectTroubleBrewingLineup).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledWith(
    "start_room_game",
    expect.objectContaining({
      p_ruleset_id: "bad-moon-rising",
      p_min_players: 7,
    }),
  );
  const stored = rpc.mock.calls[0][1].p_secret_state;
  const roster = new Set(badMoonRisingRoles.map(({ id }) => id));
  expect(stored.players).toHaveLength(7);
  expect(stored.players.every(({ realRole }: { realRole: string }) => roster.has(realRole))).toBe(true);
});

it("starts with the script selected in the lobby", async () => {
  mockRoom(7);
  vi.mocked(selectTroubleBrewingLineup).mockResolvedValue({
    roleLineup: ["washerwoman", "librarian", "chef", "empath", "slayer", "poisoner", "imp"],
    source: "seeded-random-fallback",
    balanceReviewSucceeded: false,
  });

  expect((await startRoom("trouble-brewing")).status).toBe(201);
  expect(rpc).toHaveBeenCalledWith("start_room_game", expect.objectContaining({ p_ruleset_id: "trouble-brewing" }));
});

it("assigns the requested local development role to the host", async () => {
  mockRoom(7);
  vi.mocked(selectTroubleBrewingLineup).mockResolvedValue({
    roleLineup: ["washerwoman", "librarian", "chef", "empath", "slayer", "poisoner", "imp"],
    source: "seeded-random-fallback",
    balanceReviewSucceeded: false,
  });

  expect((await startRoom("trouble-brewing", "imp")).status).toBe(201);
  const stored = rpc.mock.calls[0][1].p_secret_state;
  expect(stored.players.find(({ id }: { id: string }) => id === "player-0")?.realRole).toBe("imp");
});

it("uses BMR's seven-player minimum", async () => {
  mockRoom(6);
  expect((await startRoom()).status).toBe(409);
  expect(rpc).not.toHaveBeenCalled();
});
