"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./ScriptSetup.module.css";

const pluralize = (name: string, count: number) =>
  count === 1 ? name : name + "s";

export default function ScriptSetup({
  counts,
  roomCode,
  setupNote,
}: {
  counts: Record<number, [number, number, number, number]>;
  roomCode?: string;
  setupNote: string;
}) {
  const [playerCount, setPlayerCount] = useState(7);
  const manuallyChosen = useRef(false);
  useEffect(() => {
    if (!roomCode) return;
    const controller = new AbortController();
    void fetch(`/api/rooms/${roomCode}/preview`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((preview: { playerCount?: number } | null) => {
        if (
          !manuallyChosen.current &&
          preview?.playerCount &&
          counts[preview.playerCount]
        )
          setPlayerCount(preview.playerCount);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [counts, roomCode]);
  const [townsfolk, outsiders, minions, demons] = counts[playerCount];
  const teams = [
    {
      name: "Good team",
      color: "goals__good",
      types: [
        { name: "Townsfolk", style: "townsfolk", count: townsfolk },
        {
          name: pluralize("Outsider", outsiders),
          style: "outsider",
          count: outsiders,
        },
      ],
    },
    {
      name: "Evil team",
      color: "goals__evil",
      types: [
        { name: pluralize("Minion", minions), style: "minion", count: minions },
        { name: pluralize("Demon", demons), style: "demon", count: demons },
      ],
    },
  ];

  return (
    <section className="section" aria-labelledby="setup-heading">
      <h2 id="setup-heading" className="section-title section-title--pixel">
        Player setup
      </h2>
      <p className="section-subtitle">
        The number of players decides how many of each character type are in the
        game.
      </p>
      <div className={`panel ${styles.setup}`}>
        <div className="field-group">
          <label className="field-label" htmlFor="setup-count">
            Number of players
          </label>
          <select
            id="setup-count"
            className="field"
            value={playerCount}
            onChange={(event) => {
              manuallyChosen.current = true;
              setPlayerCount(Number(event.target.value));
            }}
          >
            {Object.keys(counts).map((count) => (
              <option value={count} key={count}>
                {count} players
              </option>
            ))}
          </select>
        </div>
        <div className={styles.teams} aria-live="polite">
          {teams.map((team) => (
            <div key={team.name}>
              <h3 className={`${styles["team-name"]} ${team.color}`}>
                {team.name}
              </h3>
              <ul className={styles.counts}>
                {team.types.map((type) => (
                  <li key={type.style}>
                    <span className={`${styles.count} team-tag--${type.style}`}>
                      {type.count}
                    </span>{" "}
                    {type.name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p className="muted small" style={{ margin: "12px 0 0" }}>
        Some characters change these numbers. {setupNote}
      </p>
    </section>
  );
}
