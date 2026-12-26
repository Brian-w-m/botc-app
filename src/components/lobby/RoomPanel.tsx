import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clipboard, LoaderCircle } from "lucide-react";
import type { Lobby, LobbyPlayer } from "@/hooks/useLobby";

type Props = {
  code: string;
  lobby: Lobby;
  me?: LobbyPlayer;
  copied: boolean;
  selectedRulesetId: string;
  scriptBusy: boolean;
  startBusy: boolean;
  readyBusy: boolean;
  seatingBusy: boolean;
  onCopyCode: () => void;
  onSelectRuleset: (rulesetId: string) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
  children?: ReactNode;
};

export default function RoomPanel({
  code,
  lobby,
  me,
  copied,
  selectedRulesetId,
  scriptBusy,
  startBusy,
  readyBusy,
  seatingBusy,
  onCopyCode,
  onSelectRuleset,
  onToggleReady,
  onStartGame,
  children,
}: Props) {
  const canSetUp = !lobby.game || lobby.game.phase === "finished";
  const playerCount = lobby.players.length;
  const readyCount = lobby.players.filter(
    (player) => player.is_bot || player.is_ready,
  ).length;
  const selectedRuleset = lobby.availableRulesets.find(
    (ruleset) => ruleset.id === selectedRulesetId,
  );
  const selectedRulesetRange = selectedRuleset
    ? { min: selectedRuleset.minPlayers, max: selectedRuleset.maxPlayers }
    : lobby.rulesetPlayerRange;
  const selectedScriptAvailable = Boolean(selectedRuleset);
  const minPlayers = selectedRulesetRange?.min ?? 5;
  const maxPlayers = selectedRulesetRange?.max ?? 15;
  const playersNeeded = minPlayers - playerCount;
  const playersOver = playerCount - maxPlayers;

  return (
    <section className="panel">
      <div className="row row--wrap">
        <div>
          <p className="eyebrow">Room code</p>
          <p className="code-text code-text--large">{code}</p>
        </div>
        <button
          className="btn btn--secondary btn--small"
          onClick={onCopyCode}
          aria-label="Copy invite link"
        >
          {copied ? <Check size={17} /> : <Clipboard size={17} />}
          {copied ? "Copied" : "Copy invite link"}
        </button>
      </div>
      <div className="divider" />
      <div className="row">
        <div>
          <p style={{ margin: 0 }}>
            Players ready{" "}
            <strong className="whitespace-nowrap">
              {readyCount} / {playerCount}
            </strong>
          </p>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            {playersNeeded > 0
              ? `${playersNeeded} more player${playersNeeded === 1 ? "" : "s"} needed (${minPlayers}–${maxPlayers})`
              : playersOver > 0
                ? `${playersOver} player${playersOver === 1 ? "" : "s"} too many (${minPlayers}–${maxPlayers})`
                : `${minPlayers}–${maxPlayers} players`}
          </p>
        </div>
        {me?.is_host && canSetUp && (
          <label className="btn btn--secondary btn--small select-button">
            Change script
            <select
              value={selectedRulesetId}
              onChange={(event) => onSelectRuleset(event.target.value)}
              disabled={startBusy || scriptBusy}
            >
              {lobby.availableRulesets.map((ruleset) => (
                <option key={ruleset.id} value={ruleset.id}>
                  {ruleset.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {me?.is_host && canSetUp && !selectedScriptAvailable && (
        <p className="muted small">
          The selected script is unavailable on the server.
        </p>
      )}
      {canSetUp && (
        <div className="button-row">
          <div className="flex flex-auto gap-2">
            {children}
            <button
              onClick={onToggleReady}
              disabled={!me || readyBusy}
              className={"btn" + (me?.is_ready ? " btn--secondary" : "")}
            >
              {readyBusy && <LoaderCircle className="animate-spin" size={18} />}
              {me?.is_ready ? "I need a moment" : "I’m ready"}
            </button>
          </div>
          {me?.is_host && (
            <button
              onClick={onStartGame}
              className="btn"
              disabled={
                startBusy ||
                scriptBusy ||
                seatingBusy ||
                !selectedScriptAvailable ||
                !selectedRulesetRange ||
                playerCount < selectedRulesetRange.min ||
                playerCount > selectedRulesetRange.max ||
                readyCount < playerCount
              }
            >
              {startBusy && <LoaderCircle className="animate-spin" size={18} />}
              {lobby.game?.phase === "finished"
                ? "Start a new game"
                : "Start game"}
            </button>
          )}
        </div>
      )}
      {lobby.game && lobby.game.phase !== "finished" && (
        <Link
          href={"/room/" + code + "/play"}
          className="btn btn--full"
          style={{ marginTop: 16 }}
        >
          Open game <ArrowRight size={18} />
        </Link>
      )}
    </section>
  );
}
