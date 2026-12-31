import { classNames } from "@/components/ui/classNames";
import { FramedRoleSprite } from "@/components/RoleSprite";
import type { Lobby } from "@/hooks/useLobby";
import disclosure from "@/components/ui/Disclosure.module.css";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import list from "@/components/ui/List.module.css";
import teams from "@/components/Team.module.css";
import styles from "./PreviousGames.module.css";

type Props = {
  games: Lobby["gameHistory"];
};

export default function PreviousGames({ games }: Props) {
  return (
    <section className={flow.section}>
      <h2 className={text.heading}>Previous games</h2>
      <ul className={classNames(list.list, styles.history)}>
        {games.map((game) => (
          <li key={game.id} className={styles.game}>
            <details>
              <summary
                className={classNames(disclosure.summary, disclosure.body)}
              >
                Game {game.gameNumber} · {game.winner ?? "Finished"} · Day{" "}
                {game.dayNumber} ·{" "}
                {new Date(game.finishedAt).toLocaleDateString()}
              </summary>
              {game.publicState.endReason && (
                <p className={text.muted}>{game.publicState.endReason}</p>
              )}
              {game.publicState.revealedRoles?.length ? (
                <ul className={list.list}>
                  {game.publicState.revealedRoles.map((player) => (
                    <li className={list.row} key={player.playerId}>
                      <FramedRoleSprite roleName={player.roleName} size={44} />
                      <span>
                        {player.displayName} · {player.roleName} ·{" "}
                        <span className={teams[player.team.toLowerCase()]}>
                          {player.team}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={text.muted}>
                  Role reveal is unavailable for this game.
                </p>
              )}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
