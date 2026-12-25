"use client";

import { useEffect, useRef, useState } from "react";

const teams = ["Townsfolk", "Outsiders", "Minions", "Demon"];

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
  const selected = counts[playerCount];

  return (
    <section className="panel" aria-labelledby="setup-heading">
      <h2 id="setup-heading" className="ribbon">
        Player setup
      </h2>
      <p className="section-subtitle">
        The number of players decides how many of each character type are in the
        game. Townsfolk and Outsiders are good. Minions and the Demon are evil.
      </p>
      <div className="field-group" style={{ marginTop: 18 }}>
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
      <ul className="list" style={{ marginTop: 18 }}>
        {teams.map((team, index) => (
          <li className="list-row row" key={team}>
            <span>{team}</span>
            <span style={{ fontSize: 22 }}>{selected[index]}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">
        Some characters change these numbers. {setupNote}
      </p>
    </section>
  );
}
