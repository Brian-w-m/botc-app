"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
import RoleSprite from "@/components/RoleSprite";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";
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
  game: {
    id: string;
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

  useEffect(() => {
    let active = true;
    void params.then(({ code: routeCode }) => {
      if (!active) return;
      const normalized = routeCode.toUpperCase();
      setCode(normalized);
      const savedToken = getPlayerSession(normalized);
      setToken(savedToken);
      if (!savedToken) setLoading(false);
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
      if (!response.ok)
        throw new Error(result.error ?? "Unable to load the room.");
      setLobby(result);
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
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Copy wasn’t available. Select the room code to copy it.");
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
        body: JSON.stringify({ commandId: crypto.randomUUID() }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to start the game.");
      window.location.assign(`/room/${code}/play`);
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
  const readyCount =
    lobby?.players.filter((player) => player.is_ready).length ?? 0;

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href="/" className="text-link">← Home</Link>
            <span className="status">{lobby?.game?.phase === "finished" ? "Game finished" : lobby?.game ? "Game in progress" : "Gathering"}</span>
          </div>
          <p className="eyebrow" style={{ marginTop: 20 }}>The Lantern Room</p>
          <h1 className="page-title page-title--pixel">{lobby?.game ? "Your table" : "Gather around"}</h1>
          <p className="page-subtitle">Trouble Brewing · {lobby?.players.length ?? 0} players at the table</p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        {!token && !loading ? (
          <section className="panel">
            <span className="ribbon">Room {code}</span>
            <h2 className="section-title">Take your seat</h2>
            <p className="section-subtitle">Choose a display name to join this room.</p>
            <div style={{ marginTop: 20 }}>
              <JoinRoomForm initialCode={code} onJoined={() => {
                setToken(getPlayerSession(code));
                setLoading(true);
              }} />
            </div>
          </section>
        ) : loading && !lobby ? (
          <p role="status" className="panel">Opening the table…</p>
        ) : lobby ? (
          <>
            <section className="panel">
              <div className="row row--wrap">
                <div>
                  <p className="eyebrow">Room code</p>
                  <p className="code-text" style={{ fontSize: 32, margin: "6px 0 0" }}>{code}</p>
                </div>
                <button className="btn btn--secondary btn--small" onClick={copyCode} aria-label="Copy room code">
                  {copied ? <Check size={17} /> : <Clipboard size={17} />}
                  {copied ? "Copied" : "Copy code"}
                </button>
              </div>
              <p className="muted" style={{ margin: "10px 0 0" }}>Share this code so friends can join on their own phones.</p>
              <div className="divider" />
              <div className="row">
                <span>Ready to begin</span>
                <strong>{readyCount} / {lobby.players.length}</strong>
              </div>
              <p className="muted small" style={{ margin: "5px 0 0" }}>
                {lobby.rulesetPlayerRange?.min ?? 5}–{lobby.rulesetPlayerRange?.max ?? 15} player seats are supported.
              </p>
              {me?.is_host && (!lobby.game || lobby.game.phase === "finished") && (
                <div style={{ marginTop: 20 }}>
                  <button onClick={() => void startGame()} className="btn btn--full"
                    disabled={startBusy || !lobby.rulesetAvailable || !lobby.rulesetPlayerRange ||
                      lobby.players.length < (lobby.rulesetPlayerRange?.min ?? Infinity) ||
                      lobby.players.length > (lobby.rulesetPlayerRange?.max ?? -Infinity)}>
                    {startBusy && <LoaderCircle className="animate-spin" size={18} />}
                    {lobby.game?.phase === "finished" ? "Start a new game" : "Start game"}
                  </button>
                  {!lobby.rulesetAvailable && <p className="muted small">Trouble Brewing is unavailable on the server.</p>}
                </div>
              )}
              {lobby.game && lobby.game.phase !== "finished" && (
                <Link href={"/room/" + code + "/play"} className="btn btn--full" style={{ marginTop: 20 }}>Open game <ArrowRight size={18} /></Link>
              )}
            </section>

            <section className="panel">
              <div className="row row--wrap">
                <div>
                  <h2 className="section-title">Players</h2>
                  <p className="section-subtitle">Seats appear in joining order here.</p>
                </div>
                <button onClick={() => void refresh()} className="btn btn--secondary btn--small" aria-label="Refresh player list">
                  <RefreshCw size={17} /> Refresh
                </button>
              </div>
              <ul className="list" style={{ marginTop: 12 }}>
                {lobby.players.map((player, index) => (
                  <li className="list-row" key={player.id}>
                    <span className="icon-frame" aria-hidden="true">
                      {player.is_bot ? <Bot size={23} /> : player.display_name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="list-row__main">
                      <span className="list-row__name">{player.display_name}{player.id === lobby.currentPlayerId ? " · you" : ""}</span>
                      <span className="muted small">{player.is_bot ? "Bot" : player.is_host ? "Room host · player" : "Joined " + (index + 1)}</span>
                    </div>
                    <span className={"status " + (player.is_ready ? "status--accent" : "")}>{player.is_ready ? "Ready" : "Waiting"}</span>
                    {me?.is_host && player.is_bot && (!lobby.game || lobby.game.phase === "finished") && (
                      <button onClick={() => void manageBot("remove", player.id)} disabled={botBusy}
                        className="btn btn--secondary btn--small" aria-label={"Remove " + player.display_name}><X size={18} /></button>
                    )}
                  </li>
                ))}
              </ul>
              <div className="screen-grid screen-grid--two" style={{ marginTop: 20 }}>
                <button onClick={() => void toggleReady()} disabled={!me || readyBusy} className={"btn btn--full " + (me?.is_ready ? "btn--secondary" : "")}>
                  {readyBusy && <LoaderCircle className="animate-spin" size={18} />}
                  {me?.is_ready ? "I need a moment" : "I’m ready"}
                </button>
                {me?.is_host && (!lobby.game || lobby.game.phase === "finished") && (
                  <button onClick={() => void manageBot("add")} disabled={botBusy || lobby.players.length >= (lobby.rulesetPlayerRange?.max ?? 15)}
                    className="btn btn--secondary btn--full"><Plus size={18} /> Add bot</button>
                )}
              </div>
            </section>

            {lobby.game?.phase === "finished" && (
              <section className="panel">
                <span className="ribbon">Game ended</span>
                <h2 className="section-title">Ready for another?</h2>
                <p className="section-subtitle">The host can adjust seats and start a new game here.</p>
                <Link href={"/room/" + code + "/play"} className="btn btn--secondary btn--full" style={{ marginTop: 18 }}>See last result</Link>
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
                          Game {game.gameNumber} · {game.winner ?? "Finished"} · Day {game.dayNumber}
                        </summary>
                        {game.publicState.revealedRoles?.length ? (
                          <ul className="list">
                            {game.publicState.revealedRoles.map((player) => (
                              <li className="list-row" key={player.playerId}>
                                <span className="icon-frame"><RoleSprite roleName={player.roleName} size={44} /></span>
                                <span>{player.displayName} · {player.roleName} · {player.team}</span>
                              </li>
                            ))}
                          </ul>
                        ) : <p className="muted">Role reveal is unavailable for this game.</p>}
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {error && <p role="alert" className="alert" style={{ marginTop: 16 }}>{error}</p>}
            <button onClick={() => void leaveRoom()} disabled={leaveBusy} className="btn btn--secondary btn--full" style={{ marginTop: 24 }}>
              <LogOut size={18} /> Leave room
            </button>
          </>
        ) : (
          <section className="panel">
            <h2 className="section-title">Room unavailable</h2>
            <p className="muted">{error || "We couldn’t load this room."}</p>
            <Link href="/join" className="btn btn--full">Join another room</Link>
          </section>
        )}
      </div>
    </main>
  );
}
