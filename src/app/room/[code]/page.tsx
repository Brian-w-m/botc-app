"use client";

import Link from "next/link";
import { BookOpen, LogOut } from "lucide-react";
import JoinPanel from "@/components/lobby/JoinPanel";
import PlayersPanel from "@/components/lobby/PlayersPanel";
import PreviousGames from "@/components/lobby/PreviousGames";
import RoomPanel from "@/components/lobby/RoomPanel";
import AvatarPicker from "@/components/lobby/AvatarPicker";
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
    isSavingAvatar,
    saveAvatar,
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
            <Link
              href={"/room/" + code + "/script?from=lobby"}
              className="btn btn--secondary btn--small"
            >
              <BookOpen size={18} aria-hidden="true" />
              {lobby?.scriptName ?? "Script"}
              {lobby && <span className="sr-only"> script</span>}
            </Link>
          </div>
          <h1 className="page-title page-title--display">
            {!token && !loading ? "Take your seat" : "Gather around"}
          </h1>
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
          <p role="status" className="section">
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
              readyBusy={readyBusy}
              seatingBusy={seatingBusy}
              onCopyCode={copyCode}
              onSelectRuleset={selectRuleset}
              onToggleReady={toggleReady}
              onStartGame={startGame}
            >
              {me && (
                <AvatarPicker
                  me={me}
                  isSavingAvatar={isSavingAvatar}
                  error={error}
                  onSave={saveAvatar}
                />
              )}
            </RoomPanel>

            <PlayersPanel
              lobby={lobby}
              me={me}
              startBusy={startBusy}
              botBusy={botBusy}
              seatingBusy={seatingBusy}
              seatingAnnouncement={seatingAnnouncement}
              randomizeSeating={randomizeSeating}
              onRefresh={refresh}
              onToggleRandomizeSeating={toggleRandomizeSeating}
              onMovePlayer={movePlayer}
              onManageBot={manageBot}
            />

            {lobby.game?.phase === "finished" && (
              <section className="section">
                <Link
                  href={"/room/" + code + "/play"}
                  className="btn btn--secondary btn--full"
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
              <div style={{ marginTop: 16 }}>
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
          <section className="section">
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
