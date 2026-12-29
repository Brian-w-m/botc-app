import type { ReactNode } from "react";
import { Check, Ellipsis, X } from "lucide-react";
import Villager, { type VillagerState } from "@/components/Villager";
import type { Avatar } from "@/domain/game/avatar";
import { getTableLayout } from "@/lib/games/table-layout";
import type { getRoundTableVote } from "@/lib/games/vote-state";
import a11y from "@/components/ui/Accessibility.module.css";
import styles from "./RoundTable.module.css";

export type RoundTablePlayer = {
  id: string;
  displayName: string;
  isBot?: boolean;
  avatar?: Avatar | null;
  alive?: boolean;
  hasGhostVote?: boolean;
  ready?: boolean;
};

type RoundTableVote = NonNullable<ReturnType<typeof getRoundTableVote>>;

type Props = {
  players: RoundTablePlayer[];
  currentPlayerId?: string;
  mode?: "game" | "lobby";
  vote?: RoundTableVote;
};

const MAX_WAITING_NAMES = 3;

function getSeatState(
  player: RoundTablePlayer,
  mode: Props["mode"],
): { label: string; villager: VillagerState } {
  if (mode === "lobby")
    return player.ready
      ? { label: "Ready", villager: "alive" }
      : { label: "Waiting", villager: "waiting" };
  if (player.alive) return { label: "Alive", villager: "alive" };
  return player.hasGhostVote
    ? { label: "Dead, can still vote once", villager: "ghost" }
    : { label: "Dead, no vote left", villager: "gravestone" };
}

function getVoteLabel(raised: boolean, counted: boolean) {
  if (counted) return raised ? "Voted yes" : "Voted no";
  return raised ? "Hand up" : "";
}

function getCenter({ players, mode, vote }: Props) {
  if (vote)
    return (
      <>
        <strong className={styles.roundtable__question}>
          Execute {vote.nomineeName}?
        </strong>
        {vote.counting && (
          <span className={styles.roundtable__number}>
            {vote.raisedPlayerIds.length}
          </span>
        )}
        {vote.counting && (
          <span>{vote.raisedPlayerIds.length === 1 ? "hand" : "hands"} up</span>
        )}
        <span>
          {vote.counting
            ? `${vote.votesNeeded} needed`
            : `${vote.votesNeeded} ${vote.votesNeeded === 1 ? "vote" : "votes"} needed`}
        </span>
      </>
    );
  if (mode === "lobby")
    return (
      <>
        <span className={styles.roundtable__number}>
          {players.filter((player) => player.ready).length}
        </span>
        <span>of {players.length} ready</span>
      </>
    );
  const aliveCount = players.filter((player) => player.alive).length;
  return (
    <>
      <span className={styles.roundtable__number}>{aliveCount}</span>
      <span>alive</span>
      <span>{players.length - aliveCount} dead</span>
    </>
  );
}

function getCaption({
  players,
  currentPlayerId,
  mode,
  vote,
}: Props): ReactNode {
  const nameOf = (id?: string | null) =>
    players.find((player) => player.id === id)?.displayName ??
    "the next player";

  if (vote?.counting) {
    if (!vote.currentVoterId) return "Counting votes";
    return (
      <>
        Counting{" "}
        <b>
          {vote.currentVoterId === currentPlayerId
            ? "your"
            : `${nameOf(vote.currentVoterId)}’s`}
        </b>{" "}
        vote
      </>
    );
  }
  if (vote) {
    const [firstId] = vote.voterIds;
    return (
      <>
        Voting starts with{" "}
        <b>{firstId === currentPlayerId ? "you" : nameOf(firstId)}</b>, then
        goes clockwise
      </>
    );
  }
  if (mode === "lobby") {
    const waiting = players
      .filter((player) => !player.ready)
      .map((player) =>
        player.id === currentPlayerId ? "you" : player.displayName,
      );
    if (waiting.length === 0) return "Everyone is ready";
    return (
      <>
        Waiting for{" "}
        <b>
          {waiting.length > MAX_WAITING_NAMES
            ? `${waiting.length} players`
            : new Intl.ListFormat("en-GB").format(waiting)}
        </b>
      </>
    );
  }
  const dead = players.filter((player) => !player.alive);
  return [
    dead.some((player) => player.hasGhostVote) && "Ghosts can still vote once.",
    dead.some((player) => !player.hasGhostVote) && "Gravestones can’t vote.",
  ]
    .filter(Boolean)
    .join(" ");
}

export default function RoundTable(props: Props) {
  const { players, currentPlayerId, mode = "game", vote } = props;
  const layout = getTableLayout(players.length);
  const caption = getCaption(props);
  const unit = (value: number) => `calc(var(--art-pixel) * ${value})`;

  return (
    <div>
      <div
        className={styles.roundtable__board}
        style={{ height: unit(layout.height) }}
      >
        <div
          className={styles.roundtable__table}
          style={{
            insetInline: `${layout.table.left}%`,
            top: unit(layout.table.top),
            height: unit(layout.table.height),
          }}
        >
          <div className={styles.roundtable__center}>{getCenter(props)}</div>
        </div>
        <ol
          className={styles.roundtable__seats}
          aria-label="Players in clockwise seating order"
        >
          {players.map((player, index) => {
            const seat = layout.seats[index];
            const { label, villager } = getSeatState(player, mode);
            const isYou = player.id === currentPlayerId;
            const isNominee = player.id === vote?.nomineeId;
            const isNow = player.id === vote?.currentVoterId;
            const raised = vote?.raisedPlayerIds.includes(player.id) ?? false;
            const canVote = vote?.voterIds.includes(player.id) ?? false;
            const counted =
              canVote &&
              vote!.orderPlayerIds.indexOf(player.id) < vote!.seatsPassed;
            const isFirst = vote?.voterIds[0] === player.id;
            const isLast = vote?.voterIds.at(-1) === player.id && !isFirst;
            const description = [
              label,
              isYou && "You",
              isNominee && "Nominee",
              isFirst && "Votes first",
              isLast && "Votes last",
              isNow && "Being counted now",
              getVoteLabel(raised, counted),
            ].filter(Boolean);

            return (
              <li
                key={player.id}
                className={[
                  styles.roundtable__seat,
                  villager === "waiting" || villager === "gravestone"
                    ? styles["roundtable__seat--muted"]
                    : "",
                  isYou ? styles["roundtable__seat--you"] : "",
                  seat.x < 50 ? styles["roundtable__seat--left"] : "",
                  isNow ? styles["roundtable__seat--now"] : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{
                  left: `${seat.x}%`,
                  top: unit(seat.y),
                  width: `${seat.width}%`,
                }}
              >
                <span className={styles.roundtable__villager}>
                  <Villager
                    playerId={player.id}
                    avatar={player.avatar}
                    state={villager}
                    isBot={player.isBot}
                    handUp={raised}
                  />
                  {villager === "waiting" && (
                    <span
                      className={styles.roundtable__bubble}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                  {isNow && (
                    <span aria-hidden="true">
                      <span className={styles.roundtable__pointer} />
                      <span className={styles.roundtable__ballot}>
                        <Ellipsis fill="currentColor" />
                      </span>
                    </span>
                  )}
                  {counted && (
                    <span
                      className={styles.roundtable__ballot}
                      aria-hidden="true"
                    >
                      {raised ? <Check /> : <X />}
                    </span>
                  )}
                  {(isFirst || isLast) && (
                    <span
                      className={styles.roundtable__turn}
                      aria-hidden="true"
                    >
                      {isFirst ? "1st" : "Last"}
                    </span>
                  )}
                </span>
                <span className={styles.roundtable__name} aria-hidden="true">
                  {isYou ? "You" : player.displayName}
                </span>
                <span className={a11y["visually-hidden"]}>
                  {player.displayName}. {description.join(". ")}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {caption && <p className={styles.roundtable__caption}>{caption}</p>}
    </div>
  );
}
