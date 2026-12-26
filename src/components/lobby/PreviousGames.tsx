import RoleSprite from "@/components/RoleSprite";
import type { Lobby } from "@/hooks/useLobby";

type Props = {
  games: Lobby["gameHistory"];
};

export default function PreviousGames({ games }: Props) {
  return (
    <section className="section">
      <h2 className="section-title">Previous games</h2>
      <ul className="list" style={{ marginTop: 12 }}>
        {games.map((game) => (
          <li key={game.id} style={{ padding: "12px 0" }}>
            <details>
              <summary className="summary-label">
                Game {game.gameNumber} · {game.winner ?? "Finished"} · Day{" "}
                {game.dayNumber} ·{" "}
                {new Date(game.finishedAt).toLocaleDateString()}
              </summary>
              {game.publicState.endReason && (
                <p className="muted">{game.publicState.endReason}</p>
              )}
              {game.publicState.revealedRoles?.length ? (
                <ul className="list">
                  {game.publicState.revealedRoles.map((player) => (
                    <li className="list-row" key={player.playerId}>
                      <span className="icon-frame">
                        <RoleSprite roleName={player.roleName} size={44} />
                      </span>
                      <span>
                        {player.displayName} · {player.roleName} ·{" "}
                        <span
                          className={"team-tag--" + player.team.toLowerCase()}
                        >
                          {player.team}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">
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
