import { Check, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { classNames } from "@/components/ui/classNames";
import RoundTable from "@/components/RoundTable";
import LobbyPlayerList from "@/components/lobby/LobbyPlayerList";
import type { Lobby, LobbyPlayer } from "@/hooks/useLobby";
import flow from "@/components/layout/Flow.module.css";
import a11y from "@/components/ui/Accessibility.module.css";
import surface from "@/components/ui/Surface.module.css";
import disclosure from "@/components/ui/Disclosure.module.css";
import styles from "./PlayersPanel.module.css";

type Props = {
  lobby: Lobby;
  me?: LobbyPlayer;
  startBusy: boolean;
  botBusy: boolean;
  seatingBusy: boolean;
  seatingAnnouncement: string;
  randomizeSeating: boolean;
  onRefresh: () => void;
  onToggleRandomizeSeating: () => void;
  onMovePlayer: (playerId: string, targetIndex: number) => void;
  onManageBot: (
    operation: "add" | "remove" | "kick",
    playerId?: string,
  ) => void;
};

export default function PlayersPanel({
  lobby,
  me,
  startBusy,
  botBusy,
  seatingBusy,
  seatingAnnouncement,
  randomizeSeating,
  onRefresh,
  onToggleRandomizeSeating,
  onMovePlayer,
  onManageBot,
}: Props) {
  const canManagePlayers = Boolean(
    me?.is_host && (!lobby.game || lobby.game.phase === "finished"),
  );

  return (
    <section className={flow.section}>
      <h2 className={a11y["visually-hidden"]}>Around the table</h2>
      <RoundTable
        mode="lobby"
        players={lobby.players.map((player) => ({
          id: player.id,
          displayName: player.display_name,
          isBot: player.is_bot,
          avatar: player.avatar,
          ready: player.is_bot || player.is_ready,
        }))}
        currentPlayerId={lobby.currentPlayerId}
      />
      <div className={surface.divider} />
      <div className={styles.players}>
        {canManagePlayers && (
          <Button
            type="button"
            onClick={() => onManageBot("add")}
            disabled={
              botBusy ||
              seatingBusy ||
              lobby.players.length >= (lobby.rulesetPlayerRange?.max ?? 15)
            }
            variant="secondary"
            size="small"
            className={styles.players__add}
          >
            <Plus size={18} /> Add bot
          </Button>
        )}
        <details>
          <summary className={disclosure.summary}>
            <span>Players ({lobby.players.length})</span>
          </summary>
          <div className={classNames(flow.row, flow.start, styles.tools)}>
            {canManagePlayers && (
              <Button
                type="button"
                variant="secondary"
                size="small"
                aria-label="Randomise seats when the game starts"
                aria-pressed={randomizeSeating}
                disabled={startBusy || botBusy || seatingBusy}
                onClick={onToggleRandomizeSeating}
              >
                {randomizeSeating && <Check size={17} />}
                Randomise
              </Button>
            )}
            <Button
              type="button"
              onClick={onRefresh}
              variant="secondary"
              size="small"
              aria-label="Refresh player list"
            >
              <RefreshCw size={17} /> Refresh
            </Button>
          </div>
          <LobbyPlayerList
            players={lobby.players}
            currentPlayerId={lobby.currentPlayerId}
            canReorder={canManagePlayers && !randomizeSeating}
            canRemovePlayers={canManagePlayers}
            busy={seatingBusy || startBusy || botBusy}
            onMove={onMovePlayer}
            onRemoveBot={(playerId) => {
              const player = lobby.players.find(({ id }) => id === playerId);
              if (player?.is_bot) onManageBot("remove", playerId);
              else if (player) onManageBot("kick", playerId);
            }}
          />
        </details>
      </div>
      <p className={a11y["visually-hidden"]} role="status" aria-live="polite">
        {seatingAnnouncement}
      </p>
    </section>
  );
}
