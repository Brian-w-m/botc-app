"use client";

import { useEffect, useRef } from "react";
import { Ghost, Hand, Skull } from "lucide-react";
import styles from "./RoundTable.module.css";

export type RoundTablePlayer = {
  id: string;
  displayName: string;
  alive?: boolean;
  hasGhostVote?: boolean;
  ready?: boolean;
};

export type RoundTableVote = {
  orderPlayerIds: string[];
  raisedPlayerIds: string[];
  seatsPassed: number;
  eligibleSeats: number;
  votesFor: number;
  votesLocked: number;
  votesNeeded: number;
  currentVoterId?: string | null;
  nomineeId: string;
};

type Props = {
  players: RoundTablePlayer[];
  currentPlayerId?: string;
  mode?: "game" | "lobby";
  vote?: RoundTableVote;
  highlightedPlayerId?: string | null;
};

export default function RoundTable({
  players,
  currentPlayerId,
  mode = "game",
  vote,
  highlightedPlayerId,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const aliveCount = players.filter((player) => player.alive).length;
  const radius = players.length > 8 ? 39 : 37.5;
  const seatingKey = players.map((player) => player.id).join("|");
  const currentVoteIndex = players.findIndex(
    (player) => player.id === vote?.currentVoterId,
  );

  useEffect(() => {
    const scrollArea = scrollRef.current;
    if (!scrollArea) return;
    if (currentVoteIndex >= 0) {
      const angle = (currentVoteIndex / players.length) * Math.PI * 2;
      const seatX =
        (0.5 + (radius / 100) * Math.sin(angle)) * scrollArea.scrollWidth;
      scrollArea.scrollLeft = seatX - scrollArea.clientWidth / 2;
    } else {
      scrollArea.scrollLeft =
        (scrollArea.scrollWidth - scrollArea.clientWidth) / 2;
    }
  }, [seatingKey, radius, currentVoteIndex, players.length]);

  return (
    <div className={vote ? styles["roundtable--voting"] : undefined}>
      <div
        className={styles.roundtable__scroll}
        ref={scrollRef}
        tabIndex={players.length > 8 ? 0 : undefined}
        aria-label={
          players.length > 8
            ? "Seating circle; scroll horizontally to see every player"
            : undefined
        }
      >
        <div
          className={
            styles.roundtable__board +
            " " +
            (players.length > 12
              ? styles["roundtable__board--large"]
              : players.length > 8
                ? styles["roundtable__board--medium"]
                : styles["roundtable__board--compact"])
          }
        >
          <div className={styles.roundtable__ring} aria-hidden="true" />
          <div className={styles.roundtable__center}>
            {vote ? (
              <>
                <span className={styles["roundtable__center-label"]}>
                  Counting now
                </span>
                <strong className={styles["roundtable__center-name"]}>
                  {players.find((player) => player.id === vote.currentVoterId)
                    ?.displayName ?? "Next seat"}
                </strong>
                <span className={styles["roundtable__center-line"]}>
                  <b>{vote.votesFor}</b> hands raised
                </span>
                <span className={styles["roundtable__center-line"]}>
                  <b>{vote.votesNeeded}</b> to lead
                </span>
              </>
            ) : mode === "lobby" ? (
              <>
                <span className={styles["roundtable__center-label"]}>
                  At the table
                </span>
                <strong className={styles["roundtable__center-big"]}>
                  {players.length}
                </strong>
                <span className={styles["roundtable__center-line"]}>
                  {players.length === 1 ? "player" : "players"}
                </span>
              </>
            ) : (
              <>
                <span className={styles["roundtable__center-label"]}>
                  Players
                </span>
                <span
                  className={`${styles["roundtable__center-line"]} ${styles["roundtable__center-line--alive"]}`}
                >
                  <b>{aliveCount}</b> alive
                </span>
                <span className={styles["roundtable__center-line"]}>
                  <b>{players.length - aliveCount}</b> dead
                </span>
              </>
            )}
          </div>
          <ol
            className={styles.roundtable__seats}
            aria-label="Players in clockwise seating order"
          >
            {players.map((player, index) => {
              const angle = (index / players.length) * Math.PI * 2;
              const orderIndex = vote?.orderPlayerIds.indexOf(player.id) ?? -1;
              const passed =
                orderIndex >= 0 && orderIndex < (vote?.seatsPassed ?? 0);
              const raised = vote?.raisedPlayerIds.includes(player.id) ?? false;
              const now = vote?.currentVoterId === player.id;
              const ballotStatus = !vote
                ? ""
                : passed
                  ? raised
                    ? "Locked"
                    : ""
                  : raised
                    ? "Hand up"
                    : "";
              const lifeStatus =
                mode === "lobby"
                  ? player.ready
                    ? "Ready"
                    : "Waiting"
                  : player.alive
                    ? "Alive"
                    : player.hasGhostVote
                      ? "Dead, ghost vote available"
                      : "Dead, ghost vote used";
              const seatDescription = [
                lifeStatus,
                ballotStatus,
                currentPlayerId === player.id ? "You" : "",
                vote?.nomineeId === player.id ? "Nominee" : "",
              ]
                .filter(Boolean)
                .join(". ");

              return (
                <li
                  key={player.id}
                  className={[
                    styles.roundtable__seat,
                    mode === "lobby"
                      ? player.ready
                        ? styles["roundtable__seat--ready"]
                        : styles["roundtable__seat--waiting"]
                      : player.alive
                        ? styles["roundtable__seat--alive"]
                        : player.hasGhostVote
                          ? styles["roundtable__seat--ghost"]
                          : styles["roundtable__seat--spent"],
                    now || highlightedPlayerId === player.id
                      ? styles["roundtable__seat--now"]
                      : "",
                    vote?.nomineeId === player.id
                      ? styles["roundtable__seat--nominee"]
                      : "",
                    raised ? styles["roundtable__seat--raised"] : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={{
                    left: `${50 + radius * Math.sin(angle)}%`,
                    top: `${50 - radius * Math.cos(angle)}%`,
                  }}
                  aria-label={`${player.displayName}${seatDescription ? `. ${seatDescription}` : ""}`}
                >
                  {!player.alive && mode !== "lobby" && (
                    <span
                      className={styles["roundtable__life-icon"]}
                      aria-hidden="true"
                    >
                      {player.hasGhostVote ? (
                        <Ghost size={14} />
                      ) : (
                        <Skull size={14} />
                      )}
                    </span>
                  )}
                  <span className={styles.roundtable__name}>
                    {player.displayName}
                  </span>
                  {vote && (
                    <span
                      className={
                        styles.roundtable__ballot +
                        (passed && raised
                          ? " " + styles["roundtable__ballot--locked"]
                          : "")
                      }
                    >
                      {raised && !passed && (
                        <Hand size={12} aria-hidden="true" />
                      )}
                      {ballotStatus}
                    </span>
                  )}
                  {!vote && currentPlayerId === player.id && (
                    <span className={styles.roundtable__you}>You</span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      {mode === "lobby" ? (
        <div className={styles.roundtable__legend} aria-hidden="true">
          <span>
            <i
              className={`${styles.roundtable__key} ${styles["roundtable__seat--ready"]}`}
            />
            Ready
          </span>
          <span>
            <i
              className={`${styles.roundtable__key} ${styles["roundtable__seat--waiting"]}`}
            />
            Waiting
          </span>
        </div>
      ) : (
        <div className={styles.roundtable__legend} aria-label="Seat colours">
          <span>
            <i
              className={`${styles.roundtable__key} ${styles["roundtable__key--alive"]}`}
            />
            Alive
          </span>
          <span>
            <i
              className={`${styles.roundtable__key} ${styles["roundtable__key--ghost"]}`}
            />
            <Ghost size={13} aria-hidden="true" />
            Dead · ghost vote
          </span>
          <span>
            <i
              className={`${styles.roundtable__key} ${styles["roundtable__key--spent"]}`}
            />
            <Skull size={13} aria-hidden="true" />
            Dead · vote used
          </span>
        </div>
      )}
    </div>
  );
}
