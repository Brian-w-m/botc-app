"use client";

import Link from "next/link";
import { LogOut } from "lucide-react";
import ScriptMenu from "@/components/script/ScriptMenu";
import RoundTable from "@/components/RoundTable";
import JoinPanel from "@/components/lobby/JoinPanel";
import PlayersPanel from "@/components/lobby/PlayersPanel";
import PreviousGames from "@/components/lobby/PreviousGames";
import RoomPanel from "@/components/lobby/RoomPanel";
import { useLobby } from "@/hooks/useLobby";
import { useRoomSession } from "@/hooks/useRoomSession";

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
          <JoinPanel
            code={code}
            error={error}
            setToken={setToken}
            setLoading={setLoading}
          />
        ) : loading && !lobby ? (
          <p role="status" className="panel">
            Opening the table…
          </p>
        ) : lobby ? (
          <>
            <RoomPanel
              code={code}
              lobby={lobby}
              me={me}
              copied={copied}
              selectedRulesetId={selectedRulesetId}
              scriptBusy={scriptBusy}
              startBusy={startBusy}
              seatingBusy={seatingBusy}
              onCopyCode={copyCode}
              onSelectRuleset={selectRuleset}
              onStartGame={startGame}
            />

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

            <PlayersPanel
              lobby={lobby}
              me={me}
              readyBusy={readyBusy}
              startBusy={startBusy}
              botBusy={botBusy}
              seatingBusy={seatingBusy}
              seatingAnnouncement={seatingAnnouncement}
              randomizeSeating={randomizeSeating}
              onRefresh={refresh}
              onToggleReady={toggleReady}
              onToggleRandomizeSeating={toggleRandomizeSeating}
              onMovePlayer={movePlayer}
              onManageBot={manageBot}
            />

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
              <PreviousGames games={lobby.gameHistory} />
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
