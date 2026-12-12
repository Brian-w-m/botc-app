"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clipboard,
  LoaderCircle,
  LogOut,
  Plus,
  RefreshCw,
} from "lucide-react";
import JoinRoomForm from "@/components/JoinRoomForm";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import ScriptMenu from "@/components/ScriptMenu";
import RoleSprite from "@/components/RoleSprite";
import RoundTable from "@/components/RoundTable";
import LobbyPlayerList from "@/components/LobbyPlayerList";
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
  room: { id: string; code: string; status: string; ruleset_id?: string };
  players: LobbyPlayer[];
  currentPlayerId: string;
  rulesetId: string;
  availableRulesets: Array<{
    id: string;
    name: string;
    minPlayers: number;
    maxPlayers: number;
    roles: Array<{ id: string; name: string }>;
  }>;
  scriptName: string;
  rulesetAvailable: boolean;
  rulesetPlayerRange: { min: number; max: number } | null;
  game: {
    id: string;
    rulesetId: string;
    phase: string;
    dayNumber: number;
    version: number;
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
  const [scriptBusy, setScriptBusy] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  const [seatingBusy, setSeatingBusy] = useState(false);
  const [seatingAnnouncement, setSeatingAnnouncement] = useState("");
  const [copied, setCopied] = useState(false);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [selectedRulesetId, setSelectedRulesetId] = useState("");
  const [randomizeSeating, setRandomizeSeating] = useState(false);
  const [developmentRoleId, setDevelopmentRoleId] = useState("");

  useEffect(() => {
    let active = true;
    void params.then(({ code: routeCode }) => {
      if (!active) return;
      const normalized = routeCode.toUpperCase();
      setCode(normalized);
      setRandomizeSeating(
        window.sessionStorage.getItem(`randomize-seating:${normalized}`) ===
          "true",
      );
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
          result.rulesetId ||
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

  async function selectRuleset(rulesetId: string) {
    const previousRulesetId = selectedRulesetId;
    setSelectedRulesetId(rulesetId);
    setScriptBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/ruleset`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rulesetId }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to save the script choice.");
      if (result.lobby) {
        setLobby(result.lobby);
        setSelectedRulesetId(result.lobby.rulesetId ?? rulesetId);
      } else {
        await refresh();
      }
    } catch (cause) {
      setSelectedRulesetId(previousRulesetId);
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save the script choice.",
      );
    } finally {
      setScriptBusy(false);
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
      const body: {
        commandId: string;
        rulesetId: string;
        randomizeSeating: boolean;
        developmentRoleId?: string;
      } = {
        commandId: createCommandId(),
        rulesetId: selectedRulesetId,
        randomizeSeating,
      };
      if (developmentRoleId) body.developmentRoleId = developmentRoleId;
      const response = await fetch(`/api/rooms/${code}/game/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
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

  async function manageBot(
    operation: "add" | "remove" | "kick",
    playerId?: string,
  ) {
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
          operation === "add"
            ? { operation }
            : operation === "remove"
              ? { operation, botPlayerId: playerId }
              : { operation, playerId },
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

  async function movePlayer(playerId: string, targetIndex: number) {
    if (
      !lobby ||
      !me?.is_host ||
      (lobby.game && lobby.game.phase !== "finished") ||
      seatingBusy ||
      startBusy ||
      botBusy
    )
      return;
    const fromIndex = lobby.players.findIndex(
      (player) => player.id === playerId,
    );
    if (
      fromIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= lobby.players.length ||
      fromIndex === targetIndex
    )
      return;

    const nextPlayers = [...lobby.players];
    const [movedPlayer] = nextPlayers.splice(fromIndex, 1);
    nextPlayers.splice(targetIndex, 0, movedPlayer);
    setSeatingBusy(true);
    setSeatingAnnouncement("");
    setLobby({ ...lobby, players: nextPlayers });
    try {
      const response = await fetch(`/api/rooms/${code}/seating`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          playerIds: nextPlayers.map((player) => player.id),
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to change the seating order.");
      if (result.lobby) setLobby(result.lobby);
      else await refresh();
      setSeatingAnnouncement(
        `${movedPlayer.display_name} moved to seat ${targetIndex + 1}.`,
      );
    } catch (cause) {
      setLobby(lobby);
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to change the seating order.",
      );
    } finally {
      setSeatingBusy(false);
    }
  }

  function toggleRandomizeSeating() {
    const next = !randomizeSeating;
    setRandomizeSeating(next);
    window.sessionStorage.setItem(`randomize-seating:${code}`, String(next));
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
  const showDevelopmentRolePicker =
    process.env.NODE_ENV !== "production" && Boolean(me?.is_host);
  const selectedRulesetRange = selectedRuleset
    ? { min: selectedRuleset.minPlayers, max: selectedRuleset.maxPlayers }
    : lobby?.rulesetPlayerRange;
  const canReorderSeats = Boolean(
    me?.is_host &&
    !randomizeSeating &&
    (!lobby?.game || lobby.game.phase === "finished"),
  );
  const canManageLobbyPlayers = Boolean(
    me?.is_host && (!lobby?.game || lobby.game.phase === "finished"),
  );
  const selectedScriptAvailable = Boolean(selectedRuleset);

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href="/" className="text-link">
              ← Home
            </Link>
            <div className="row" style={{ gap: 8 }}>
              <span className="status">
                {lobby?.game?.phase === "finished"
                  ? "Game finished"
                  : lobby?.game
                    ? "Game in progress"
                    : "Gathering"}
              </span>
              <ScriptMenu />
            </div>
          </div>
          <p className="eyebrow" style={{ marginTop: 20 }}>
            The Lantern Room
          </p>
          <h1 className="page-title page-title--display">
            {lobby?.game ? "Your table" : "Gather around"}
          </h1>
          <p className="page-subtitle">
            {lobby
              ? `${lobby.scriptName} · ${lobby.players.length} players`
              : `Room ${code}`}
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
                {selectedRulesetRange?.min ?? 5}–
                {selectedRulesetRange?.max ?? 15} seats
              </p>
              {me?.is_host &&
                (!lobby.game || lobby.game.phase === "finished") && (
                  <div style={{ marginTop: 20 }}>
                    <div className="field-group" style={{ marginBottom: 16 }}>
                      <label className="field-label" htmlFor="lobby-script">
                        {lobby.game?.phase === "finished"
                          ? "Script for next game"
                          : "Script"}
                      </label>
                      <select
                        id="lobby-script"
                        className="field"
                        value={selectedRulesetId}
                        onChange={(event) => {
                          setDevelopmentRoleId("");
                          void selectRuleset(event.target.value);
                        }}
                        disabled={startBusy || scriptBusy}
                      >
                        {lobby.availableRulesets.map((ruleset) => (
                          <option key={ruleset.id} value={ruleset.id}>
                            {ruleset.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {showDevelopmentRolePicker && (
                      <div className="field-group" style={{ marginBottom: 16 }}>
                        <label
                          className="field-label"
                          htmlFor="development-role"
                        >
                          Your role (local development)
                        </label>
                        <select
                          id="development-role"
                          className="field"
                          value={developmentRoleId}
                          onChange={(event) =>
                            setDevelopmentRoleId(event.target.value)
                          }
                          disabled={startBusy || scriptBusy}
                        >
                          <option value="">Random role</option>
                          {selectedRuleset?.roles.map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.name}
                            </option>
                          ))}
                        </select>
                        <p className="muted small">
                          For local testing only. Some roles may not fit the
                          current player count.
                        </p>
                      </div>
                    )}
                    <button
                      onClick={() => void startGame()}
                      className="btn btn--full"
                      disabled={
                        startBusy ||
                        scriptBusy ||
                        seatingBusy ||
                        !selectedScriptAvailable ||
                        !selectedRulesetRange ||
                        lobby.players.length < selectedRulesetRange.min ||
                        lobby.players.length > selectedRulesetRange.max ||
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
                    {!selectedScriptAvailable && (
                      <p className="muted small">
                        The selected script is unavailable on the server.
                      </p>
                    )}
                    {selectedRulesetRange &&
                      lobby.players.length < selectedRulesetRange.min && (
                        <p className="muted small">
                          Add {selectedRulesetRange.min - lobby.players.length}{" "}
                          more seat
                          {selectedRulesetRange.min - lobby.players.length === 1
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
                <div
                  className="row"
                  style={{ justifyContent: "flex-end", gap: 8 }}
                >
                  {me?.is_host &&
                    (!lobby.game || lobby.game.phase === "finished") && (
                      <button
                        type="button"
                        className={
                          randomizeSeating
                            ? "btn btn--small"
                            : "btn btn--secondary btn--small"
                        }
                        aria-label="Randomise seats when the game starts"
                        aria-pressed={randomizeSeating}
                        disabled={startBusy || botBusy || seatingBusy}
                        onClick={toggleRandomizeSeating}
                      >
                        Randomise
                      </button>
                    )}
                  <button
                    onClick={() => void refresh()}
                    className="btn btn--secondary btn--small"
                    aria-label="Refresh player list"
                  >
                    <RefreshCw size={17} /> Refresh
                  </button>
                </div>
              </div>
              <LobbyPlayerList
                players={lobby.players}
                currentPlayerId={lobby.currentPlayerId}
                canReorder={canReorderSeats}
                canRemovePlayers={canManageLobbyPlayers}
                busy={seatingBusy || startBusy || botBusy}
                announcement={seatingAnnouncement}
                onMove={(playerId, targetIndex) =>
                  void movePlayer(playerId, targetIndex)
                }
                onRemoveBot={(playerId) => {
                  const player = lobby.players.find(
                    ({ id }) => id === playerId,
                  );
                  if (player?.is_bot) void manageBot("remove", playerId);
                  else if (player) void manageBot("kick", playerId);
                }}
              />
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
                        seatingBusy ||
                        lobby.players.length >=
                          (lobby.rulesetPlayerRange?.max ?? 15)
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
