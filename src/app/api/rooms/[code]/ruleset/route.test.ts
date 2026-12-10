import { beforeEach, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadRoomContext } from "@/lib/rooms/context";
import { PATCH } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rooms/context", () => ({ loadRoomContext: vi.fn() }));
vi.mock("@/lib/rooms/session", () => ({
  getPlayerSessionHash: () => "session-hash",
  logSupabaseError: vi.fn(),
}));
vi.mock("@/lib/rooms/realtime", () => ({ publishRoomVersionAfterResponse: vi.fn() }));

const maybeSingle = vi.fn();
const rpc = vi.fn();
const update = vi.fn();
const statusFilter = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadRoomContext).mockResolvedValue({
    ok: true,
    context: {
      room: { id: "room-id", code: "7KQ2MP", status: "lobby", ruleset_id: "trouble-brewing" },
      player: { id: "host-id", display_name: "Host", is_host: true, is_ready: true, is_bot: false },
      game: null,
      players: [],
      commandSeen: false,
    },
  });
  maybeSingle.mockResolvedValue({ data: { id: "room-id" }, error: null });
  update.mockReturnValue({
    eq: vi.fn().mockReturnValue({
      in: statusFilter.mockReturnValue({
        select: vi.fn().mockReturnValue({ maybeSingle }),
      }),
    }),
  });
  rpc.mockResolvedValue({ data: { status: "not_found" }, error: null });
  vi.mocked(createAdminClient).mockReturnValue({
    from: vi.fn().mockReturnValue({ update }),
    rpc,
  } as unknown as NonNullable<ReturnType<typeof createAdminClient>>);
});

function selectScript(rulesetId = "bad-moon-rising") {
  return PATCH(
    new Request("http://localhost/api/rooms/7KQ2MP/ruleset", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rulesetId }),
    }),
    { params: Promise.resolve({ code: "7KQ2MP" }) },
  );
}

it("only lets the host update the room script", async () => {
  vi.mocked(loadRoomContext).mockResolvedValueOnce({
    ok: true,
    context: {
      room: { id: "room-id", code: "7KQ2MP", status: "lobby" },
      player: { id: "player-id", display_name: "Player", is_host: false, is_ready: true, is_bot: false },
      game: null,
      players: [],
      commandSeen: false,
    },
  });

  expect((await selectScript()).status).toBe(403);
  expect(update).not.toHaveBeenCalled();
});

it("refuses to change the script once a game is in progress", async () => {
  maybeSingle.mockResolvedValueOnce({ data: null, error: null });

  expect((await selectScript()).status).toBe(409);
  expect(statusFilter).toHaveBeenCalledWith("status", ["lobby", "finished"]);
  expect(update).toHaveBeenCalledWith({
    ruleset_id: "bad-moon-rising",
    updated_at: expect.any(String),
  });
});

it("saves a valid script selection", async () => {
  expect((await selectScript()).status).toBe(200);
  expect(statusFilter).toHaveBeenCalledWith("status", ["lobby", "finished"]);
  expect(update).toHaveBeenCalledWith({
    ruleset_id: "bad-moon-rising",
    updated_at: expect.any(String),
  });
});

it("rejects scripts that are not installed", async () => {
  expect((await selectScript("unknown-script")).status).toBe(400);
  expect(update).not.toHaveBeenCalled();
});
