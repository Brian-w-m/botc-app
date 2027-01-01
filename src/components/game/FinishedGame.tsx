import { Skull } from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import { ButtonLink } from "@/components/ui/Button";
import type { PublicGameView } from "@/domain/game/types";
import { FramedRoleSprite } from "@/components/RoleSprite";
import PublicNoticeItem from "@/components/game/PublicNoticeItem";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import disclosure from "@/components/ui/Disclosure.module.css";
import list from "@/components/ui/List.module.css";
import teams from "@/components/Team.module.css";
import styles from "./FinishedGame.module.css";

type Props = {
  code: string;
  publicView?: PublicGameView;
};

export default function FinishedGame({ code, publicView }: Props) {
  return (
    <section className={flow.section}>
      <div role="status">
        <h2 className={classNames(text.heading, text.pixel)}>
          {publicView?.headline ?? "The game has ended"}
        </h2>
        <p className={text.subtitle}>
          {publicView?.endReason ?? "The final roles are now public."}
        </p>
      </div>
      {Boolean(publicView?.notices?.length) && (
        <details className={styles.recap}>
          <summary className={classNames(disclosure.summary, disclosure.pixel)}>
            How the last day ended
          </summary>
          <ul>
            {publicView?.notices.map((notice, index) => (
              <PublicNoticeItem key={index + notice} notice={notice} />
            ))}
          </ul>
        </details>
      )}
      {publicView?.revealedRoles && (
        <ul className={classNames(list.list, styles.roles)}>
          {publicView.revealedRoles.map((player) => (
            <li className={list.row} key={player.playerId}>
              <FramedRoleSprite roleName={player.roleName} size={44} />
              <div className={list.main}>
                <span className={list.name}>{player.displayName}</span>
                <span className={text.supportingText}>
                  {player.roleName} ·{" "}
                  <span className={teams[player.team.toLowerCase()]}>
                    {player.team}
                  </span>
                </span>
                {player.believedAs && (
                  <span
                    className={classNames(text.supportingText, styles.belief)}
                  >
                    Believed they were {player.believedAs}
                  </span>
                )}
              </div>
              {!player.alive && (
                <span className={styles.dead}>
                  <Skull size={16} aria-hidden="true" />
                  Dead
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <ButtonLink
        href={"/room/" + code}
        fullWidth
        className={styles.returnLink}
      >
        Return to lobby
      </ButtonLink>
    </section>
  );
}
