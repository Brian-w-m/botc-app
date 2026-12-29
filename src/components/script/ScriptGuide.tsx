"use client";

import { useState } from "react";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import { ButtonLink } from "@/components/ui/Button";
import AbilityNote from "@/components/AbilityNote";
import { FramedRoleSprite } from "@/components/RoleSprite";
import ScriptSetup from "@/components/script/ScriptSetup";
import type { RoleDefinition } from "@/lib/games/role-definition";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import styles from "./ScriptGuide.module.css";

const teams = [
  { name: "Townsfolk", label: "Townsfolk", style: "townsfolk" },
  { name: "Outsider", label: "Outsiders", style: "outsider" },
  { name: "Minion", label: "Minions", style: "minion" },
  { name: "Demon", label: "Demon", style: "demon" },
] as const;

const glossary = [
  [
    "In play",
    "A character chosen for this game. This guide shows every character, including ones that are not in play.",
  ],
  [
    "Neighbor",
    "A player next to another player in seating order. An ability that says alive neighbors skips dead players.",
  ],
  [
    "Poisoned",
    "A poisoned character's ability does not work normally while the effect lasts.",
  ],
  [
    "Red herring",
    "A good player who can appear to the Fortune Teller as the Demon. Their identity is secret.",
  ],
  [
    "Grimoire",
    "The Storyteller's private record of the game. Only a character whose ability permits it can see it.",
  ],
] as const;

type ScriptGuideProps = {
  roles: RoleDefinition[];
  counts: Record<number, [number, number, number, number]>;
  gameHref?: string;
  roomCode?: string;
  setupNote: string;
};

export default function ScriptGuide({
  roles,
  counts,
  gameHref,
  roomCode,
  setupNote,
}: ScriptGuideProps) {
  const [expandedRoles, setExpandedRoles] = useState<Set<string>>(
    () => new Set(),
  );
  const [collapsedTeams, setCollapsedTeams] = useState<Set<string>>(
    () => new Set(),
  );
  const allExpanded = expandedRoles.size === roles.length;

  function toggleRole(roleId: string) {
    setExpandedRoles((current) => {
      const next = new Set(current);
      if (next.has(roleId)) next.delete(roleId);
      else next.add(roleId);
      return next;
    });
  }

  function toggleTeam(teamName: string) {
    setCollapsedTeams((current) => {
      const next = new Set(current);
      if (next.has(teamName)) next.delete(teamName);
      else next.add(teamName);
      return next;
    });
  }

  return (
    <>
      <section
        aria-labelledby="guide-help-heading"
        className={styles["help-section"]}
      >
        <details>
          <summary className={styles["help-summary"]} id="guide-help-heading">
            New to the village? Key terms
            <ChevronDown
              size={20}
              className={`${styles.chevron} ${styles["chevron--accent"]}`}
              aria-hidden="true"
            />
          </summary>
          <dl className={styles.glossary}>
            {glossary.map(([term, meaning]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>

      <section
        aria-labelledby="characters-heading"
        className={styles["guide-section"]}
      >
        <div className={flow.row}>
          <h2
            className={classNames(text.heading, text.pixel)}
            id="characters-heading"
          >
            Characters
          </h2>
          <button
            type="button"
            className={styles["expand-all"]}
            onClick={() =>
              setExpandedRoles(
                allExpanded ? new Set() : new Set(roles.map((role) => role.id)),
              )
            }
          >
            {allExpanded ? (
              <ChevronsDownUp size={16} aria-hidden="true" />
            ) : (
              <ChevronsUpDown size={16} aria-hidden="true" />
            )}
            {allExpanded ? "Collapse all" : "Expand all"}
          </button>
        </div>
        <p className={text.subtitle}>
          All {roles.length} characters are shown here. Tap one to read its
          ability; this list does not reveal who is in play.
        </p>
        <div className={styles["team-stack"]}>
          {teams.map((team) => {
            const teamRoles = roles.filter((role) => role.team === team.name);
            const isCollapsed = collapsedTeams.has(team.name);
            const roleListId = "team-roles-" + team.style;
            return (
              <section
                key={team.name}
                className={styles["team-section"]}
                aria-labelledby={"team-heading-" + team.style}
              >
                <h3
                  id={"team-heading-" + team.style}
                  className={classNames(
                    styles["team-ribbon"],
                    styles["team-ribbon--" + team.style],
                  )}
                >
                  <button
                    type="button"
                    className={styles["team-toggle"]}
                    aria-controls={roleListId}
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleTeam(team.name)}
                  >
                    {team.label} · {teamRoles.length}
                    <ChevronDown
                      size={20}
                      className={styles.chevron}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <ul
                  id={roleListId}
                  className={styles["role-list"]}
                  hidden={isCollapsed}
                >
                  {teamRoles.map((role) => (
                    <li key={role.id}>
                      <details
                        className={styles["role-card"]}
                        open={expandedRoles.has(role.id)}
                      >
                        <summary
                          className={styles["role-summary"]}
                          onClick={(event) => {
                            event.preventDefault();
                            toggleRole(role.id);
                          }}
                        >
                          <FramedRoleSprite roleName={role.name} size={36} />
                          <span className={styles["role-name"]}>
                            {role.name}
                          </span>
                          <ChevronDown
                            size={20}
                            className={`${styles.chevron} ${styles["chevron--accent"]}`}
                            aria-hidden="true"
                          />
                        </summary>
                        <div className={styles["role-details"]}>
                          <p>{role.ability}</p>
                          <AbilityNote ability={role.ability} />
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </section>

      <div id="setup" className={styles["anchor-target"]}>
        <ScriptSetup
          counts={counts}
          roomCode={roomCode}
          setupNote={setupNote}
        />
      </div>
      {gameHref && (
        <ButtonLink href={gameHref} variant="secondary" fullWidth>
          Return to game
        </ButtonLink>
      )}
    </>
  );
}
