import type { PlayerPrivateView, PublicGameView } from "@/domain/game/types";
import ActionChoices from "@/components/game/ActionChoices";
import RoleSprite from "@/components/RoleSprite";

type Props = {
  phase: string;
  privateView?: PlayerPrivateView | null;
  players: PublicGameView["players"];
  currentPlayerId?: string;
  canShowRole: boolean;
  busy: boolean;
  onReveal: () => void;
  onHide: () => void;
  onAction: (action: PlayerPrivateView["actions"][number]) => void;
};

function PrivateInformation({ value }: { value: string }) {
  if (!value.startsWith("Grimoire: ")) return <>{value}</>;
  return (
    <>
      <span>Grimoire</span>
      <ul className="list" style={{ marginTop: 10 }}>
        {value
          .slice("Grimoire: ".length)
          .split("; ")
          .map((entry, index) => (
            <li className="list-row" key={index + entry}>
              {entry}
            </li>
          ))}
      </ul>
    </>
  );
}

export default function PrivateRoleView({
  phase,
  privateView,
  players,
  currentPlayerId,
  canShowRole,
  busy,
  onReveal,
  onHide,
  onAction,
}: Props) {
  const roleActions =
    privateView?.actions.filter(
      (action) =>
        action.command.type !== "NOMINATE" &&
        action.command.type !== "VOTE" &&
        action.command.type !== "SLAYER_SHOT" &&
        action.command.type !== "DAY_ROLE_CLAIM" &&
        action.command.type !== "ADVANCE_VOTE" &&
        action.command.type !== "ADVANCE_NOMINATION" &&
        action.command.type !== "OPEN_NOMINATIONS" &&
        action.command.type !== "CLOSE_NOMINATIONS",
    ) ?? [];
  const slayerClaimActions =
    phase === "day"
      ? (privateView?.actions.filter(
          (action) => action.command.type === "SLAYER_SHOT",
        ) ?? [])
      : [];
  const cannibalAbilityActions =
    privateView?.role.id === "cannibal" &&
    slayerClaimActions.length > 0 &&
    slayerClaimActions.every((action) => action.label.startsWith("Choose "));
  const gossipClaimActions =
    phase === "day"
      ? (privateView?.actions.filter(
          (action) => action.command.type === "DAY_ROLE_CLAIM",
        ) ?? [])
      : [];
  const longestRoleWord =
    privateView?.role.name
      .split(" ")
      .reduce((longest, word) => Math.max(longest, word.length), 0) ?? 0;

  return (
    <section className="panel">
      <span className="ribbon">Private role</span>
      {!privateView ? (
        <>
          <h2 className="section-title">Waiting for your information</h2>
          <p className="muted">
            Your private role appears here when the game is ready.
          </p>
        </>
      ) : !canShowRole ? (
        <>
          <h2 className="section-title">Only for your eyes</h2>
          <p className="muted">Turn your screen away before revealing.</p>
          <button
            className="btn btn--full"
            style={{ marginTop: 18 }}
            onClick={onReveal}
          >
            Reveal private view
          </button>
        </>
      ) : (
        <>
          <div className="icon-frame icon-frame--large">
            <RoleSprite roleName={privateView.role.name} size={88} />
          </div>
          <h2
            className={
              "private-role-name" +
              (longestRoleWord >= 12
                ? " private-role-name--very-long"
                : longestRoleWord >= 10
                  ? " private-role-name--long"
                  : "")
            }
          >
            {privateView.role.name}
          </h2>
          <p
            className={
              "team-tag team-tag--" + privateView.role.team.toLowerCase()
            }
          >
            {privateView.role.team}
          </p>
          {phase === "night" &&
            roleActions.some(
              (action) => action.command.type === "NIGHT_CHOOSE",
            ) && (
              <p className="status status--accent" style={{ marginTop: 14 }}>
                Action needed now
              </p>
            )}
          <div className="divider" />
          <p className="ability-text">{privateView.role.ability}</p>
          {phase === "night" && privateView.prompt && (
            <div className="panel panel--now" style={{ marginTop: 22 }}>
              <p className="eyebrow">What to do now</p>
              <p style={{ margin: "8px 0 0" }}>{privateView.prompt}</p>
            </div>
          )}
          {roleActions.length > 0 && (
            <div
              className={phase === "night" ? "panel panel--now" : ""}
              style={{ marginTop: 22 }}
            >
              {phase === "night" && (
                <h3
                  className="section-title"
                  style={{ fontSize: 21, marginBottom: 12 }}
                >
                  Make your choice
                </h3>
              )}
              <ActionChoices
                actions={roleActions}
                players={players}
                onAction={onAction}
                busy={busy}
                label="Choose a player"
                selfId={currentPlayerId}
                selfTargetWarning={
                  privateView.role.name === "Imp"
                    ? "Choosing yourself kills you tonight. If an eligible Minion is alive, they become the Imp."
                    : undefined
                }
              />
            </div>
          )}
          {gossipClaimActions.length > 0 && (
            <details className="panel" style={{ marginTop: 22 }}>
              <summary className="event-summary">Claim Gossip</summary>
              <div style={{ marginTop: 16 }}>
                <ActionChoices
                  actions={gossipClaimActions}
                  players={players}
                  onAction={onAction}
                  busy={busy}
                  label="Choose a player to make a statement about"
                />
              </div>
            </details>
          )}
          {slayerClaimActions.length > 0 && (
            <details className="panel" style={{ marginTop: 22 }}>
              <summary className="event-summary">
                {cannibalAbilityActions
                  ? "Claim Slayer (optional)"
                  : privateView.role.id === "slayer"
                    ? "Use Slayer ability (optional)"
                    : "Claim Slayer (optional)"}
              </summary>
              <p className="section-subtitle">
                {cannibalAbilityActions
                  ? "Your shot is announced to the table. If your ability works and you choose the Demon, they die."
                  : privateView.role.id === "slayer"
                    ? "Once per game during the day, publicly choose a player; the Demon dies if chosen."
                    : "Anyone can claim Slayer during the day. Your shot is announced to the table; only a real Slayer can kill."}
              </p>
              <div style={{ marginTop: 16 }}>
                <ActionChoices
                  actions={slayerClaimActions}
                  players={players}
                  onAction={onAction}
                  busy={busy}
                  label="Choose a target"
                />
              </div>
            </details>
          )}
          {privateView.information.length > 0 && (
            <section className="panel panel--now" style={{ marginTop: 22 }}>
              <h3 className="section-title" style={{ fontSize: 21 }}>
                Information received
              </h3>
              <ul className="notice-list" style={{ marginTop: 12 }}>
                {[...privateView.information].reverse().map((info, index) => (
                  <li key={index + "-" + info}>
                    <PrivateInformation value={info} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <button
            type="button"
            className="btn btn--full"
            style={{ marginTop: 18 }}
            onClick={onHide}
          >
            Hide private view
          </button>
        </>
      )}
    </section>
  );
}
