"use client";

import { useEffect, useRef } from "react";
import { Ghost, Hand, Skull } from "lucide-react";

export type RoundTablePlayer = {
  id: string;
  displayName: string;
  alive?: boolean;
  hasGhostVote?: boolean;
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
    <div
      className={
        "roundtable" +
        (vote
          ? " roundtable--voting"
          : mode === "lobby"
            ? " roundtable--lobby"
            : "")
      }
    >
      <div
        className="roundtable__scroll"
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
            "roundtable__board" +
            (players.length > 12
              ? " roundtable__board--large"
              : players.length > 8
                ? " roundtable__board--medium"
                : " roundtable__board--compact")
          }
        >
          <div className="roundtable__ring" aria-hidden="true" />
          <div className="roundtable__center">
            {vote ? (
              <>
                <span className="roundtable__center-label">Counting now</span>
                <strong className="roundtable__center-name">
                  {players.find((player) => player.id === vote.currentVoterId)
                    ?.displayName ?? "Next seat"}
                </strong>
                <span className="roundtable__center-line">
                  {vote.seatsPassed}/{vote.eligibleSeats} counted
                </span>
                <span className="roundtable__center-line">
                  <b>{vote.votesFor}</b> hands raised
                </span>
                <span className="roundtable__center-line">
                  <b>{vote.votesNeeded}</b> to lead
                </span>
                <span className="roundtable__center-small">
                  {vote.votesLocked} yes locked
                </span>
              </>
            ) : mode === "lobby" ? (
              <>
                <span className="roundtable__center-label">At the table</span>
                <strong className="roundtable__center-big">
                  {players.length}
                </strong>
                <span className="roundtable__center-line">
                  {players.length === 1 ? "player" : "players"}
                </span>
              </>
            ) : (
              <>
                <span className="roundtable__center-label">Players</span>
                <span className="roundtable__center-line roundtable__center-line--alive">
                  <b>{aliveCount}</b> alive
                </span>
                <span className="roundtable__center-line">
                  <b>{players.length - aliveCount}</b> dead
                </span>
              </>
            )}
          </div>
          <ol
            className="roundtable__seats"
            aria-label="Players in clockwise seating order"
          >
            {players.map((player, index) => {
              const angle = (index / players.length) * Math.PI * 2;
              const orderIndex = vote?.orderPlayerIds.indexOf(player.id) ?? -1;
              const passed =
                orderIndex >= 0 && orderIndex < (vote?.seatsPassed ?? 0);
              const raised = vote?.raisedPlayerIds.includes(player.id) ?? false;
              const now = vote?.currentVoterId === player.id;
              const skipped = Boolean(
                vote && !player.alive && !player.hasGhostVote && !raised,
              );
              const ballotStatus = !vote
                ? ""
                : skipped
                  ? "No vote"
                  : passed
                    ? raised
                      ? "Yes locked"
                      : "No locked"
                    : now
                      ? raised
                        ? "Now: up"
                        : "Now: down"
                      : raised
                        ? "Hand up"
                        : "Waiting";
              const lifeStatus =
                mode === "lobby"
                  ? ""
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
                    "roundtable__seat",
                    mode === "lobby"
                      ? "roundtable__seat--lobby"
                      : player.alive
                        ? "roundtable__seat--alive"
                        : player.hasGhostVote
                          ? "roundtable__seat--ghost"
                          : "roundtable__seat--spent",
                    now || highlightedPlayerId === player.id
                      ? "roundtable__seat--now"
                      : "",
                    vote?.nomineeId === player.id
                      ? "roundtable__seat--nominee"
                      : "",
                    raised ? "roundtable__seat--raised" : "",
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
                    <span className="roundtable__life-icon" aria-hidden="true">
                      {player.hasGhostVote ? (
                        <Ghost size={14} />
                      ) : (
                        <Skull size={14} />
                      )}
                    </span>
                  )}
                  <span className="roundtable__name">{player.displayName}</span>
                  {vote && (
                    <span className="roundtable__ballot">
                      {raised && !passed && (
                        <Hand size={12} aria-hidden="true" />
                      )}
                      {ballotStatus}
                    </span>
                  )}
                  {!vote && currentPlayerId === player.id && (
                    <span className="roundtable__you">You</span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      {mode !== "lobby" && (
        <div className="roundtable__legend" aria-label="Seat colours">
          <span>
            <i className="roundtable__key roundtable__key--alive" />
            Alive
          </span>
          <span>
            <i className="roundtable__key roundtable__key--ghost" />
            <Ghost size={13} aria-hidden="true" />
            Dead · ghost vote
          </span>
          <span>
            <i className="roundtable__key roundtable__key--spent" />
            <Skull size={13} aria-hidden="true" />
            Dead · vote used
          </span>
        </div>
      )}
    </div>
  );
}
