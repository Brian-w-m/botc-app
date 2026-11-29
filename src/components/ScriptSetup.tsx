"use client";

import { useState } from "react";

const teams = ["Townsfolk", "Outsiders", "Minions", "Demon"];

export default function ScriptSetup({
  counts,
}: {
  counts: Record<number, [number, number, number, number]>;
}) {
  const [playerCount, setPlayerCount] = useState(7);
  const selected = counts[playerCount];

  return (
    <section className="panel" aria-labelledby="setup-heading">
      <span className="ribbon">Player setup</span>
      <h2 id="setup-heading" className="section-title">Seats at the table</h2>
      <p className="section-subtitle">Choose a player count to see the usual character mix.</p>
      <div className="field-group" style={{ marginTop: 18 }}>
        <label className="field-label" htmlFor="setup-count">Number of players</label>
        <select id="setup-count" className="field" value={playerCount}
          onChange={(event) => setPlayerCount(Number(event.target.value))}>
          {Object.keys(counts).map((count) => (
            <option value={count} key={count}>{count} players</option>
          ))}
        </select>
      </div>
      <ul className="list" style={{ marginTop: 18 }}>
        {teams.map((team, index) => (
          <li className="list-row row" key={team}>
            <span>{team}</span>
            <strong style={{ fontSize: 22 }}>{selected[index]}</strong>
          </li>
        ))}
      </ul>
      <p className="muted small">The Baron can alter the Townsfolk and Outsider counts during setup.</p>
    </section>
  );
}
