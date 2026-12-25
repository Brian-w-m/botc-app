import { Skull } from "lucide-react";
import Link from "next/link";
import type { PublicGameView } from "@/domain/game/types";
import RoleSprite from "@/components/RoleSprite";
import PublicNoticeItem from "@/components/game/PublicNoticeItem";

type Props = {
  code: string;
  publicView?: PublicGameView;
};

export default function FinishedGame({ code, publicView }: Props) {
  return (
    <section className="section">
      <div role="status">
        <h2 className="section-title section-title--pixel">
          {publicView?.headline ?? "The game has ended"}
        </h2>
        <p className="section-subtitle">
          {publicView?.endReason ?? "The final roles are now public."}
        </p>
      </div>
      {Boolean(publicView?.notices?.length) && (
        <details style={{ marginTop: 16 }}>
          <summary className="event-summary event-summary--pixel">
            How the last day ended
          </summary>
          <ul className="log">
            {publicView?.notices.map((notice, index) => (
              <PublicNoticeItem key={index + notice} notice={notice} />
            ))}
          </ul>
        </details>
      )}
      {publicView?.revealedRoles && (
        <ul className="list" style={{ marginTop: 20 }}>
          {publicView.revealedRoles.map((player) => (
            <li className="list-row" key={player.playerId}>
              <span className="icon-frame">
                <RoleSprite roleName={player.roleName} size={44} />
              </span>
              <div className="list-row__main">
                <span className="list-row__name">{player.displayName}</span>
                <span className="muted small">
                  {player.roleName} ·{" "}
                  <span className={"team-tag--" + player.team.toLowerCase()}>
                    {player.team}
                  </span>
                </span>
                {player.believedAs && (
                  <span className="muted small" style={{ display: "block" }}>
                    Believed they were {player.believedAs}
                  </span>
                )}
              </div>
              {!player.alive && (
                <span className="dead-label">
                  <Skull size={16} aria-hidden="true" />
                  Dead
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Link
        href={"/room/" + code}
        className="btn btn--full"
        style={{ marginTop: 24 }}
      >
        Return to lobby
      </Link>
    </section>
  );
}
