import Link from "next/link";
import type { PublicGameView } from "@/domain/game/types";
import RoleSprite from "@/components/RoleSprite";
import PublicNoticeItem from "@/components/game/PublicNoticeItem";

type Props = {
  code: string;
  publicView?: PublicGameView;
  showFinalRoles: boolean;
  onRevealRoles: () => void;
};

export default function FinishedGame({
  code,
  publicView,
  showFinalRoles,
  onRevealRoles,
}: Props) {
  return (
    <section className="panel panel--now" role="status">
      <span className="ribbon">The end</span>
      <h2 className="section-title">
        {publicView?.headline ?? "The game has ended"}
      </h2>
      <p className="section-subtitle">
        {publicView?.endReason ?? "The final roles are now public."}
      </p>
      {Boolean(publicView?.notices?.length) && (
        <details style={{ marginTop: 16 }}>
          <summary className="summary-label">How the last day ended</summary>
          <ul className="event-list">
            {publicView?.notices.map((notice, index) => (
              <PublicNoticeItem key={index + notice} notice={notice} />
            ))}
          </ul>
        </details>
      )}
      {!showFinalRoles && publicView?.revealedRoles && (
        <button
          className="btn btn--secondary btn--full"
          style={{ marginTop: 20 }}
          onClick={onRevealRoles}
        >
          Reveal all roles
        </button>
      )}
      {showFinalRoles && publicView?.revealedRoles && (
        <ul className="list" style={{ marginTop: 20 }}>
          {publicView.revealedRoles.map((player) => (
            <li className="list-row" key={player.playerId}>
              <span className="icon-frame">
                <RoleSprite roleName={player.roleName} size={44} />
              </span>
              <div className="list-row__main">
                <span className="list-row__name">{player.displayName}</span>
                <span className="muted small">
                  {player.roleName} · {player.team}
                  {player.alive ? "" : " · dead"}
                </span>
                {player.believedAs && (
                  <span className="muted small" style={{ display: "block" }}>
                    Believed they were {player.believedAs}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link
        href={"/room/" + code}
        className="btn btn--full"
        style={{ marginTop: 20 }}
      >
        Return to lobby
      </Link>
    </section>
  );
}
