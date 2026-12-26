import { Check, Plus, RefreshCw } from "lucide-react";
import RoundTable from "@/components/RoundTable";
import LobbyPlayerList from "@/components/lobby/LobbyPlayerList";
import type { Lobby, LobbyPlayer } from "@/hooks/useLobby";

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
    <section className="section">
      <div className="row row--wrap">
        <h2 className="section-title">Around the table</h2>
        {canManagePlayers && (
          <button
            type="button"
            onClick={() => onManageBot("add")}
            disabled={
              botBusy ||
              seatingBusy ||
              lobby.players.length >= (lobby.rulesetPlayerRange?.max ?? 15)
            }
            className="btn btn--secondary btn--small"
          >
            <Plus size={18} /> Add bot
          </button>
        )}
      </div>
      <RoundTable
        mode="lobby"
        players={lobby.players.map((player) => ({
          id: player.id,
          displayName: player.display_name,
          ready: player.is_bot || player.is_ready,
        }))}
        currentPlayerId={lobby.currentPlayerId}
      />
      <div className="divider" />
      <details>
        <summary className="event-summary">
          <span>Players ({lobby.players.length})</span>
        </summary>
        <div className="row row--start" style={{ margin: "8px 0" }}>
          {canManagePlayers && (
            <button
              type="button"
              className="btn btn--secondary btn--small"
              aria-label="Randomise seats when the game starts"
              aria-pressed={randomizeSeating}
              disabled={startBusy || botBusy || seatingBusy}
              onClick={onToggleRandomizeSeating}
            >
              {randomizeSeating && <Check size={17} />}
              Randomise
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="btn btn--secondary btn--small"
            aria-label="Refresh player list"
          >
            <RefreshCw size={17} /> Refresh
          </button>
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
      <p className="sr-only" role="status" aria-live="polite">
        {seatingAnnouncement}
      </p>
    </section>
  );
}
