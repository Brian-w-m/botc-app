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
  seatingBusy: boolean;
  onCopyCode: () => void;
  onSelectRuleset: (rulesetId: string) => void;
  onStartGame: () => void;
};

export default function RoomPanel({
  code,
  lobby,
  me,
  copied,
  selectedRulesetId,
  scriptBusy,
  startBusy,
  seatingBusy,
  onCopyCode,
  onSelectRuleset,
  onStartGame,
}: Props) {
  const humanReady = lobby.players.filter(
    (player) => !player.is_bot && player.is_ready,
  ).length;
  const humanCount = lobby.players.filter((player) => !player.is_bot).length;
  const selectedRuleset = lobby.availableRulesets.find(
    (ruleset) => ruleset.id === selectedRulesetId,
  );
  const selectedRulesetRange = selectedRuleset
    ? { min: selectedRuleset.minPlayers, max: selectedRuleset.maxPlayers }
    : lobby.rulesetPlayerRange;
  const selectedScriptAvailable = Boolean(selectedRuleset);

  return (
    <section className="panel">
      <div className="row row--wrap">
        <div>
          <p className="eyebrow">Room code</p>
          <p className="code-text" style={{ fontSize: 32, margin: "6px 0 0" }}>
            {code}
          </p>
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
        <span>Players ready</span>
        <strong>
          {humanReady} / {humanCount}
        </strong>
      </div>
      <p className="muted small" style={{ margin: "5px 0 0" }}>
        {selectedRulesetRange?.min ?? 5}–{selectedRulesetRange?.max ?? 15} seats
      </p>
      {me?.is_host && (!lobby.game || lobby.game.phase === "finished") && (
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
              onChange={(event) => onSelectRuleset(event.target.value)}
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
            onClick={onStartGame}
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
            {startBusy && <LoaderCircle className="animate-spin" size={18} />}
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
                Add {selectedRulesetRange.min - lobby.players.length} more seat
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
  );
}
