"use client";

import { BookOpen, LogOut } from "lucide-react";
import {
  PageShell,
  PageHeader,
  PageContent,
  PageTitle,
  BackLink,
  HeaderRow,
} from "@/components/layout/PageLayout";
import { ButtonLink, Button } from "@/components/ui/Button";
import { Feedback } from "@/components/ui/Feedback";
import JoinPanel from "@/components/lobby/JoinPanel";
import PlayersPanel from "@/components/lobby/PlayersPanel";
import PreviousGames from "@/components/lobby/PreviousGames";
import RoomPanel from "@/components/lobby/RoomPanel";
import AvatarPicker from "@/components/lobby/AvatarPicker";
import { useLobby } from "@/hooks/useLobby";
import { useRoomSession } from "@/hooks/useRoomSession";
import a11y from "@/components/ui/Accessibility.module.css";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import styles from "./Lobby.module.css";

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
    <PageShell>
      <PageHeader>
        <HeaderRow>
          <BackLink href="/">← Home</BackLink>
          <ButtonLink
            href={"/room/" + code + "/script?from=lobby"}
            variant="secondary"
            size="small"
          >
            <BookOpen size={18} aria-hidden="true" />
            {lobby?.scriptName ?? "Script"}
            {lobby && <span className={a11y["visually-hidden"]}> script</span>}
          </ButtonLink>
        </HeaderRow>
        <PageTitle>
          {!token && !loading ? "Take your seat" : "Gather around"}
        </PageTitle>
      </PageHeader>
      <PageContent narrow>
        {!token && !loading ? (
          <JoinPanel
            code={code}
            error={error}
            setToken={setToken}
            setLoading={setLoading}
          />
        ) : loading && !lobby ? (
          <p role="status" className={flow.section}>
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
              <section className={flow.section}>
                <ButtonLink
                  href={"/room/" + code + "/play"}
                  variant="secondary"
                  fullWidth
                >
                  See last result
                </ButtonLink>
              </section>
            )}

            {lobby.gameHistory?.length > 0 && (
              <PreviousGames games={lobby.gameHistory} />
            )}
            {error && (
              <Feedback role="alert" className={styles.feedback}>
                {error}
              </Feedback>
            )}
            {(!lobby.game || lobby.game.phase === "finished") && (
              <div className={styles["leave-room"]}>
                <Button
                  onClick={() => void leaveRoom()}
                  disabled={leaveBusy}
                  variant="secondary"
                  fullWidth
                >
                  <LogOut size={18} /> Leave room
                </Button>
              </div>
            )}
          </>
        ) : (
          <section className={flow.section}>
            <h2 className={text.heading}>Room unavailable</h2>
            <p className={text.muted}>
              {error || "We couldn’t load this room."}
            </p>
            <ButtonLink href="/join" fullWidth>
              Join another room
            </ButtonLink>
          </section>
        )}
      </PageContent>
    </PageShell>
  );
}
