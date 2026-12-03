"use client";

import { useEffect, useRef, useState } from "react";

const teams = ["Townsfolk", "Outsiders", "Minions", "Demon"];

export default function ScriptSetup({
  counts,
  roomCode,
  setupNote,
}: {
  counts: Record<number, [number, number, number, number]>;
  roomCode: string;
  setupNote?: string;
}) {
  const [playerCount, setPlayerCount] = useState(7);
  const manuallyChosen = useRef(false);
  useEffect(() => {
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
      <span className="ribbon">Player setup</span>
      <h2 id="setup-heading" className="section-title">
        Seats at the table
      </h2>
      <p className="section-subtitle">
        Choose a player count to see the base team mix, before character
        effects. These counts do not reveal the characters in your game.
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
        {setupNote ??
          "If the Baron is in play, two Outsiders replace two Townsfolk. This guide does not show whether the Baron is in play."}
      </p>
    </section>
  );
}
