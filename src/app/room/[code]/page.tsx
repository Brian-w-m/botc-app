"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Check,
  Clipboard,
  LoaderCircle,
  LogOut,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import JoinRoomForm from "@/components/JoinRoomForm";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import RoleSprite from "@/components/RoleSprite";
import RoundTable from "@/components/RoundTable";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";
import { createCommandId } from "@/lib/rooms/command-id";
import {
  forgetPlayerSession,
  getPlayerSession,
} from "@/lib/rooms/client-session";

type LobbyPlayer = {
  id: string;
  display_name: string;
  is_host: boolean;
  is_ready: boolean;
  is_bot: boolean;
};

type Lobby = {
  room: { id: string; code: string; status: string };
  players: LobbyPlayer[];
  currentPlayerId: string;
  rulesetAvailable: boolean;
  rulesetPlayerRange: { min: number; max: number } | null;
  availableRulesets: Array<{
    id: string;
    name: string;
    minPlayers: number;
    maxPlayers: number;
  }>;
  game: {
    id: string;
    phase: string;
    dayNumber: number;
    version: number;
    rulesetId: string;
  } | null;
  gameHistory: Array<{
    id: number;
    gameNumber: number;
    rulesetId: string;
    rulesetVersion: string;
    dayNumber: number;
    winner: string | null;
    finishedAt: string;
    publicState: {
      endReason?: string;
      revealedRoles?: Array<{
        playerId: string;
        displayName: string;
        roleName: string;
        team: string;
      }>;
    };
  }>;
};

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const router = useRouter();
  // Next 15 provides route params as a promise; unwrap it in an effect-friendly way.
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [readyBusy, setReadyBusy] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [startBusy, setStartBusy] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [selectedRulesetId, setSelectedRulesetId] = useState("");

  useEffect(() => {
    let active = true;
    void params.then(({ code: routeCode }) => {
      if (!active) return;
      const normalized = routeCode.toUpperCase();
      setCode(normalized);
      const savedToken = getPlayerSession(normalized);
      setToken(savedToken);
      setLoading(Boolean(savedToken));
    });
    return () => {
      active = false;
    };
  }, [params]);

  const refresh = useCallback(async () => {
    if (!code || !token) return;
    try {
      const response = await fetch(`/api/rooms/${code}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          setToken("");
          setLobby(null);
        }
        throw new Error(result.error ?? "Unable to load the room.");
      }
      setLobby(result);
      setSelectedRulesetId(
        (current) =>
          current ||
          result.game?.rulesetId ||
          result.availableRulesets?.[0]?.id ||
          "",
      );
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to refresh the room.",
      );
    } finally {
      setLoading(false);
    }
  }, [code, token]);

  useEffect(() => {
    if (!token) return;
    void refresh();
  }, [refresh, token]);

  // Realtime pushes a signal on every change, so polling is only a safety net.
  // Poll quickly only while the Realtime channel is not connected.
  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(
      () => void refresh(),
      realtimeLive ? 15_000 : 2500,
    );
    return () => window.clearInterval(timer);
  }, [realtimeLive, refresh, token]);

  useEffect(() => {
    const roomId = lobby?.room.id;
    const client = getBrowserSupabaseClient();
    if (!roomId || !client || !token) return;

    const channel = client
      .channel(`room:${roomId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "room_state_changed" }, () => {
        void refresh();
      })
      .subscribe((status) => setRealtimeLive(status === "SUBSCRIBED"));

    return () => {
      setRealtimeLive(false);
      void client.removeChannel(channel);
    };
  }, [lobby?.room.id, refresh, token]);

  async function toggleReady() {
    const current = lobby?.players.find(
      (player) => player.id === lobby.currentPlayerId,
    );
    if (!current) return;
    setReadyBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/ready`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ready: !current.is_ready }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to update your status.");
      if (result.lobby) setLobby(result.lobby);
      else await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to update your status.",
      );
    } finally {
      setReadyBusy(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/room/${code}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError(
        "Copy wasn’t available. Share this room code with your friends.",
      );
    }
  }

  async function leaveRoom() {
    setLeaveBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/session`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to leave the room.");
      const displayName =
        lobby?.players.find((player) => player.id === lobby.currentPlayerId)
          ?.display_name ?? "";
      forgetPlayerSession(code, displayName);
      setToken("");
      setLobby(null);
      setLoading(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to leave the room.",
      );
    } finally {
      setLeaveBusy(false);
    }
  }

  async function startGame() {
    setStartBusy(true);
    setError("");
    try {
      const endpoint = lobby?.game?.phase === "finished" ? "restart" : "start";
      const response = await fetch(`/api/rooms/${code}/game/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          commandId: createCommandId(),
          rulesetId: selectedRulesetId,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to start the game.");
      router.replace(`/room/${code}/play`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to start the game.",
      );
    } finally {
      setStartBusy(false);
    }
  }

  async function manageBot(operation: "add" | "remove", botPlayerId?: string) {
    setBotBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/bots`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          operation === "add" ? { operation } : { operation, botPlayerId },
        ),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to update bot seats.");
      if (result.lobby) setLobby(result.lobby);
      else await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update bot seats.",
      );
    } finally {
      setBotBusy(false);
    }
  }

  const me = lobby?.players.find(
    (player) => player.id === lobby.currentPlayerId,
  );
  const humanReady =
    lobby?.players.filter((player) => !player.is_bot && player.is_ready)
      .length ?? 0;
  const humanCount =
    lobby?.players.filter((player) => !player.is_bot).length ?? 0;
  const selectedRuleset = lobby?.availableRulesets.find(
    (ruleset) => ruleset.id === selectedRulesetId,
  );
  const selectedRange = selectedRuleset
    ? { min: selectedRuleset.minPlayers, max: selectedRuleset.maxPlayers }
    : lobby?.rulesetPlayerRange;

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href="/" className="text-link">
              ← Home
            </Link>
            <span className="status">
              {lobby?.game?.phase === "finished"
                ? "Game finished"
                : lobby?.game
                  ? "Game in progress"
                  : "Gathering"}
            </span>
          </div>
          <p className="eyebrow" style={{ marginTop: 20 }}>
            The Lantern Room
          </p>
          <h1 className="page-title page-title--display">
            {lobby?.game ? "Your table" : "Gather around"}
          </h1>
          <p className="page-subtitle">
            {lobby?.game?.rulesetId ??
              selectedRuleset?.name ??
              "Trouble Brewing"}{" "}
            · {lobby?.players.length ?? 0} players
          </p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        {!token && !loading ? (
          <section className="panel">
            <span className="ribbon">Room {code}</span>
            <h2 className="section-title">Take your seat</h2>
            <p className="section-subtitle">
              Choose your saved seat on this device, or join with a new name.
            </p>
            <div style={{ marginTop: 20 }}>
              <SavedSeatPicker
                code={code}
                embedded
                onSelected={(_, gameInProgress) => {
                  if (gameInProgress) {
                    window.location.assign(`/room/${code}/play`);
                    return;
                  }
                  setToken(getPlayerSession(code));
                  setLoading(true);
                }}
              />
            </div>
            <div style={{ marginTop: 20 }}>
              <JoinRoomForm
                initialCode={code}
                showSavedSeats={false}
                onJoined={(_, gameInProgress) => {
                  if (gameInProgress) {
                    window.location.assign(`/room/${code}/play`);
                    return;
                  }
                  setToken(getPlayerSession(code));
                  setLoading(true);
                }}
              />
            </div>
            {error && (
              <p role="alert" className="alert" style={{ marginTop: 16 }}>
                {error}
              </p>
            )}
          </section>
        ) : loading && !lobby ? (
          <p role="status" className="panel">
            Opening the table…
          </p>
        ) : lobby ? (
          <>
            <section className="panel">
              <div className="row row--wrap">
                <div>
                  <p className="eyebrow">Room code</p>
                  <p
                    className="code-text"
                    style={{ fontSize: 32, margin: "6px 0 0" }}
                  >
                    {code}
                  </p>
                </div>
                <button
                  className="btn btn--secondary btn--small"
                  onClick={copyCode}
                  aria-label="Copy invite link"
                >
                  {copied ? <Check size={17} /> : <Clipboard size={17} />}
                  {copied ? "Copied" : "Copy invite link"}
                </button>
              </div>
              <div className="divider" />
              <div className="row">
                <span>Players ready</span>
                <strong>
                  {humanReady} / {humanCount}
                </strong>
              </div>
              <p className="muted small" style={{ margin: "5px 0 0" }}>
                {selectedRange?.min ?? 5}–{selectedRange?.max ?? 15} seats
              </p>
              {me?.is_host &&
                (!lobby.game || lobby.game.phase === "finished") && (
                  <div className="field-group" style={{ marginTop: 16 }}>
                    <label className="field-label" htmlFor="room-ruleset">
                      Script
                    </label>
                    <select
                      id="room-ruleset"
                      className="field"
                      value={selectedRulesetId}
                      onChange={(event) =>
                        setSelectedRulesetId(event.target.value)
                      }
                    >
                      {lobby.availableRulesets.map((ruleset) => (
                        <option key={ruleset.id} value={ruleset.id}>
                          {ruleset.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              {me?.is_host &&
                (!lobby.game || lobby.game.phase === "finished") && (
                  <div style={{ marginTop: 20 }}>
                    <button
                      onClick={() => void startGame()}
                      className="btn btn--full"
                      disabled={
                        startBusy ||
                        !selectedRuleset ||
                        !selectedRange ||
                        lobby.players.length <
                          (selectedRange?.min ?? Infinity) ||
                        lobby.players.length >
                          (selectedRange?.max ?? -Infinity) ||
                        humanReady < humanCount
                      }
                    >
                      {startBusy && (
                        <LoaderCircle className="animate-spin" size={18} />
                      )}
                      {lobby.game?.phase === "finished"
                        ? "Start a new game"
                        : "Start game"}
                    </button>
                    {!selectedRuleset && (
                      <p className="muted small">
                        The selected script is unavailable on the server.
                      </p>
                    )}
                    {selectedRange &&
                      lobby.players.length < selectedRange.min && (
                        <p className="muted small">
                          Add {selectedRange.min - lobby.players.length} more
                          seat
                          {selectedRange.min - lobby.players.length === 1
                            ? ""
                            : "s"}{" "}
                          to start.
                        </p>
                      )}
                    {humanReady < humanCount && (
                      <p className="muted small">
                        Waiting for {humanCount - humanReady} player
                        {humanCount - humanReady === 1 ? "" : "s"} to get ready.
                      </p>
                    )}
                  </div>
                )}
              {lobby.game && lobby.game.phase !== "finished" && (
                <Link
                  href={"/room/" + code + "/play"}
                  className="btn btn--full"
                  style={{ marginTop: 20 }}
                >
                  Open game <ArrowRight size={18} />
                </Link>
              )}
            </section>

            <section className="panel table-panel">
              <h2 className="section-title">Around the table</h2>
              <RoundTable
                mode="lobby"
                players={lobby.players.map((player) => ({
                  id: player.id,
                  displayName: player.display_name,
                }))}
                currentPlayerId={lobby.currentPlayerId}
              />
            </section>

            <section className="panel">
              <div className="row row--wrap">
                <h2 className="section-title">Players</h2>
                <button
                  onClick={() => void refresh()}
                  className="btn btn--secondary btn--small"
                  aria-label="Refresh player list"
                >
                  <RefreshCw size={17} /> Refresh
                </button>
              </div>
              <ul className="list" style={{ marginTop: 12 }}>
                {lobby.players.map((player) => (
                  <li className="list-row" key={player.id}>
                    <span className="icon-frame" aria-hidden="true">
                      {player.is_bot ? (
                        <Bot size={23} />
                      ) : (
                        player.display_name.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <div className="list-row__main">
                      <span className="list-row__name">
                        {player.display_name}
                        {player.id === lobby.currentPlayerId ? " · you" : ""}
                      </span>
                      <span className="muted small">
                        {player.is_bot
                          ? "Bot"
                          : player.is_host
                            ? "Host"
                            : "Player"}
                      </span>
                    </div>
                    <span
                      className={
                        "status " + (player.is_ready ? "status--accent" : "")
                      }
                    >
                      {player.is_ready ? "Ready" : "Waiting"}
                    </span>
                    {me?.is_host &&
                      player.is_bot &&
                      (!lobby.game || lobby.game.phase === "finished") && (
                        <button
                          onClick={() => void manageBot("remove", player.id)}
                          disabled={botBusy}
                          className="btn btn--secondary btn--small"
                          aria-label={"Remove " + player.display_name}
                        >
                          <X size={18} />
                        </button>
                      )}
                  </li>
                ))}
              </ul>
              <div
                className="screen-grid screen-grid--two"
                style={{ marginTop: 20 }}
              >
                {(!lobby.game || lobby.game.phase === "finished") && (
                  <button
                    onClick={() => void toggleReady()}
                    disabled={!me || readyBusy}
                    className={
                      "btn btn--full " + (me?.is_ready ? "btn--secondary" : "")
                    }
                  >
                    {readyBusy && (
                      <LoaderCircle className="animate-spin" size={18} />
                    )}
                    {me?.is_ready ? "I need a moment" : "I’m ready"}
                  </button>
                )}
                {me?.is_host &&
                  (!lobby.game || lobby.game.phase === "finished") && (
                    <button
                      onClick={() => void manageBot("add")}
                      disabled={
                        botBusy ||
                        lobby.players.length >= (selectedRange?.max ?? 15)
                      }
                      className="btn btn--secondary btn--full"
                    >
                      <Plus size={18} /> Add bot
                    </button>
                  )}
              </div>
            </section>

            {lobby.game?.phase === "finished" && (
              <section className="panel">
                <span className="ribbon">Game ended</span>
                <Link
                  href={"/room/" + code + "/play"}
                  className="btn btn--secondary btn--full"
                  style={{ marginTop: 18 }}
                >
                  See last result
                </Link>
              </section>
            )}

            {lobby.gameHistory?.length > 0 && (
              <section className="panel">
                <h2 className="section-title">Previous games</h2>
                <ul className="list" style={{ marginTop: 10 }}>
                  {lobby.gameHistory.map((game) => (
                    <li key={game.id} style={{ padding: "12px 0" }}>
                      <details>
                        <summary className="summary-label">
                          Game {game.gameNumber} · {game.winner ?? "Finished"} ·
                          Day {game.dayNumber} ·{" "}
                          {new Date(game.finishedAt).toLocaleDateString()}
                        </summary>
                        {game.publicState.endReason && (
                          <p className="muted">{game.publicState.endReason}</p>
                        )}
                        {game.publicState.revealedRoles?.length ? (
                          <ul className="list">
                            {game.publicState.revealedRoles.map((player) => (
                              <li className="list-row" key={player.playerId}>
                                <span className="icon-frame">
                                  <RoleSprite
                                    roleName={player.roleName}
                                    size={44}
                                  />
                                </span>
                                <span>
                                  {player.displayName} · {player.roleName} ·{" "}
                                  {player.team}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="muted">
                            Role reveal is unavailable for this game.
                          </p>
                        )}
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {error && (
              <p role="alert" className="alert" style={{ marginTop: 16 }}>
                {error}
              </p>
            )}
            {(!lobby.game || lobby.game.phase === "finished") && (
              <div style={{ marginTop: 24 }}>
                {me?.is_host && (
                  <p className="muted small">
                    Share the result before leaving; the room may close if no
                    host remains.
                  </p>
                )}
                <button
                  onClick={() => void leaveRoom()}
                  disabled={leaveBusy}
                  className="btn btn--secondary btn--full"
                >
                  <LogOut size={18} /> Leave room
                </button>
              </div>
            )}
          </>
        ) : (
          <section className="panel">
            <h2 className="section-title">Room unavailable</h2>
            <p className="muted">{error || "We couldn’t load this room."}</p>
            <Link href="/join" className="btn btn--full">
              Join another room
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
