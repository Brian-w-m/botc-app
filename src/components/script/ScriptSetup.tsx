"use client";

import { useEffect, useRef, useState } from "react";
import { classNames } from "@/components/ui/classNames";
import { FormField } from "@/components/ui/FormField";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import surface from "@/components/ui/Surface.module.css";
import field from "@/components/ui/FormField.module.css";
import teamColors from "@/components/Team.module.css";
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
      color: styles.good,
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
      color: styles.evil,
      types: [
        { name: pluralize("Minion", minions), style: "minion", count: minions },
        { name: pluralize("Demon", demons), style: "demon", count: demons },
      ],
    },
  ];

  return (
    <section className={flow.section} aria-labelledby="setup-heading">
      <h2 id="setup-heading" className={classNames(text.heading, text.pixel)}>
        Player setup
      </h2>
      <p className={text.subtitle}>
        The number of players decides how many of each character type are in the
        game.
      </p>
      <div className={classNames(surface.panel, styles.setup)}>
        <FormField id="setup-count" label="Number of players">
          <select
            id="setup-count"
            className={field.control}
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
        </FormField>
        <div className={styles.teams} aria-live="polite">
          {teams.map((team) => (
            <div key={team.name}>
              <h3 className={`${styles.teamName} ${team.color}`}>
                {team.name}
              </h3>
              <ul className={styles.counts}>
                {team.types.map((type) => (
                  <li key={type.style}>
                    <span
                      className={classNames(
                        styles.count,
                        teamColors[type.style],
                      )}
                    >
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
      <p className={classNames(text.supportingText, styles.note)}>
        Some characters change these numbers. {setupNote}
      </p>
    </section>
  );
}
