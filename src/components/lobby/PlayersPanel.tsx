import { LoaderCircle, Plus, RefreshCw } from "lucide-react";
import LobbyPlayerList from "@/components/lobby/LobbyPlayerList";
import type { Lobby, LobbyPlayer } from "@/hooks/useLobby";

type Props = {
  lobby: Lobby;
  me?: LobbyPlayer;
  readyBusy: boolean;
  startBusy: boolean;
  botBusy: boolean;
  seatingBusy: boolean;
  seatingAnnouncement: string;
  randomizeSeating: boolean;
  onRefresh: () => void;
  onToggleReady: () => void;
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
  readyBusy,
  startBusy,
  botBusy,
  seatingBusy,
  seatingAnnouncement,
  randomizeSeating,
  onRefresh,
  onToggleReady,
  onToggleRandomizeSeating,
  onMovePlayer,
  onManageBot,
}: Props) {
  const canReorderSeats = Boolean(
    me?.is_host &&
    !randomizeSeating &&
    (!lobby.game || lobby.game.phase === "finished"),
  );
  const canManageLobbyPlayers = Boolean(
    me?.is_host && (!lobby.game || lobby.game.phase === "finished"),
  );

  return (
    <section className="panel">
      <div className="row row--wrap">
        <h2 className="section-title">Players</h2>
        <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
          {me?.is_host && (!lobby.game || lobby.game.phase === "finished") && (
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
              onClick={onToggleRandomizeSeating}
            >
              Randomise
            </button>
          )}
          <button
            onClick={onRefresh}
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
        onMove={onMovePlayer}
        onRemoveBot={(playerId) => {
          const player = lobby.players.find(({ id }) => id === playerId);
          if (player?.is_bot) onManageBot("remove", playerId);
          else if (player) onManageBot("kick", playerId);
        }}
      />
      <div className="screen-grid screen-grid--two" style={{ marginTop: 20 }}>
        {(!lobby.game || lobby.game.phase === "finished") && (
          <button
            onClick={onToggleReady}
            disabled={!me || readyBusy}
            className={
              "btn btn--full " + (me?.is_ready ? "btn--secondary" : "")
            }
          >
            {readyBusy && <LoaderCircle className="animate-spin" size={18} />}
            {me?.is_ready ? "I need a moment" : "I’m ready"}
          </button>
        )}
        {me?.is_host && (!lobby.game || lobby.game.phase === "finished") && (
          <button
            onClick={() => onManageBot("add")}
            disabled={
              botBusy ||
              seatingBusy ||
              lobby.players.length >= (lobby.rulesetPlayerRange?.max ?? 15)
            }
            className="btn btn--secondary btn--full"
          >
            <Plus size={18} /> Add bot
          </button>
        )}
      </div>
    </section>
  );
}
