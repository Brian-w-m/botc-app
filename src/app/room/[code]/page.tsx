"use client";

import Link from "next/link";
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
import { useLobby } from "@/hooks/useLobby";
import { useRoomSession } from "@/hooks/useRoomSession";
import { getPlayerSession } from "@/lib/rooms/client-session";

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code, token, setToken, loading, setLoading } = useRoomSession(params);
  const {
    lobby,
    me,
    error,
    refresh,
    copied,
    copyCode,
    readyBusy,
    toggleReady,
    selectedRulesetId,
    scriptBusy,
    selectRuleset,
    startBusy,
    startGame,
    botBusy,
    manageBot,
    randomizeSeating,
    toggleRandomizeSeating,
    seatingBusy,
    seatingAnnouncement,
    movePlayer,
    leaveBusy,
    leaveRoom,
  } = useLobby({ code, token, setToken, setLoading });

  const humanReady =
    lobby?.players.filter((player) => !player.is_bot && player.is_ready)
      .length ?? 0;
  const humanCount =
    lobby?.players.filter((player) => !player.is_bot).length ?? 0;
  const selectedRuleset = lobby?.availableRulesets.find(
    (ruleset) => ruleset.id === selectedRulesetId,
  );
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
                        onChange={(event) =>
                          void selectRuleset(event.target.value)
                        }
                        disabled={startBusy || scriptBusy}
                      >
                        {lobby.availableRulesets.map((ruleset) => (
                          <option key={ruleset.id} value={ruleset.id}>
                            {ruleset.name}
                          </option>
                        ))}
                      </select>
                    </div>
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
