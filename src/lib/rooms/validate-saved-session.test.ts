import { afterEach, describe, expect, it, vi } from "vitest";
import { inspectSavedPlayerSession } from "./validate-saved-session";

afterEach(() => vi.unstubAllGlobals());

describe("saved seat resume", () => {
  it("opens an active game only after the selected player is verified", async () => {
    const fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            currentPlayerId: "player-1",
            players: [{ id: "player-1", display_name: "Alex" }],
            game: { phase: "night" },
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await inspectSavedPlayerSession("7KQ2MP", "Alex", "private-token")).toEqual({
      valid: true,
      gameInProgress: true,
    });
    expect(await inspectSavedPlayerSession("7KQ2MP", "Blair", "private-token")).toEqual({
      valid: false,
      gameInProgress: false,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/rooms/7KQ2MP",
      expect.objectContaining({
        headers: { Authorization: "Bearer private-token" },
      }),
    );
  });

  it("returns to the room when the game has finished", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            currentPlayerId: "player-1",
            players: [{ id: "player-1", display_name: "Alex" }],
            game: { phase: "finished" },
          }),
          { status: 200 },
        ),
      ),
    );

    expect(await inspectSavedPlayerSession("7KQ2MP", "Alex", "private-token")).toEqual({
      valid: true,
      gameInProgress: false,
    });
  });
});
