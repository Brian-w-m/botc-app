import type { ReactNode } from "react";
import { ArrowRight, Check, Clipboard } from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import { Button, buttonClassName, ButtonLink } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { Lobby, LobbyPlayer } from "@/hooks/useLobby";
import surface from "@/components/ui/Surface.module.css";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import styles from "./RoomPanel.module.css";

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
    <section className={surface.panel}>
      <div className={classNames(flow.row, flow.wrap)}>
        <div>
          <p className={text.eyebrow}>Room code</p>
          <p className={styles.code}>{code}</p>
        </div>
        <Button
          variant="secondary"
          size="small"
          onClick={onCopyCode}
          aria-label="Copy invite link"
        >
          {copied ? <Check size={17} /> : <Clipboard size={17} />}
          {copied ? "Copied" : "Copy invite link"}
        </Button>
      </div>
      <div className={surface.divider} />
      <div className={flow.row}>
        <div>
          <p>
            Players ready{" "}
            <strong className={styles.count}>
              {readyCount} / {playerCount}
            </strong>
          </p>
          <p className={classNames(text.supportingText, styles.detail)}>
            {playersNeeded > 0
              ? `${playersNeeded} more player${playersNeeded === 1 ? "" : "s"} needed (${minPlayers}–${maxPlayers})`
              : playersOver > 0
                ? `${playersOver} player${playersOver === 1 ? "" : "s"} too many (${minPlayers}–${maxPlayers})`
                : `${minPlayers}–${maxPlayers} players`}
          </p>
        </div>
        {me?.is_host && canSetUp && (
          <label
            className={buttonClassName({
              variant: "secondary",
              size: "small",
              className: styles.scriptPicker,
            })}
          >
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
        <p className={text.supportingText}>
          The selected script is unavailable on the server.
        </p>
      )}
      {canSetUp && (
        <div className={styles.actions}>
          <div className={styles.readyRow}>
            {children}
            <Button
              onClick={onToggleReady}
              disabled={!me || readyBusy}
              variant={me?.is_ready ? "secondary" : "primary"}
              className={styles.grow}
            >
              {readyBusy && <Spinner />}
              {me?.is_ready ? "I need a moment" : "I’m ready"}
            </Button>
          </div>
          {me?.is_host && (
            <Button
              onClick={onStartGame}
              className={styles.grow}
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
              {startBusy && <Spinner />}
              {lobby.game?.phase === "finished"
                ? "Start a new game"
                : "Start game"}
            </Button>
          )}
        </div>
      )}
      {lobby.game && lobby.game.phase !== "finished" && (
        <ButtonLink
          href={"/room/" + code + "/play"}
          fullWidth
          className={styles.openGame}
        >
          Open game <ArrowRight size={18} />
        </ButtonLink>
      )}
    </section>
  );
}
