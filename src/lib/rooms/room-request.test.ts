import { afterEach, describe, expect, it, vi } from "vitest";
import { roomRequest } from "./room-request";

const stubFetch = () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("roomRequest", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the player's token without a JSON content type when there is no body", async () => {
    const fetchMock = stubFetch();
    await roomRequest("ABC234", "token", "/game", { cache: "no-store" });
    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/ABC234/game", {
      cache: "no-store",
      headers: { Authorization: "Bearer token" },
    });
  });

  it("sends a body as JSON", async () => {
    const fetchMock = stubFetch();
    await roomRequest("ABC234", "token", "/ready", {
      method: "PATCH",
      body: { ready: false },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/rooms/ABC234/ready", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer token",
      },
      body: '{"ready":false}',
    });
  });

  it("reads the room itself when the path is empty", async () => {
    const fetchMock = stubFetch();
    await roomRequest("ABC234", "token", "");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/rooms/ABC234");
  });
});
