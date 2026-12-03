import { lunaticHooks } from "./lunatic";
import type { RoleHooks } from "./hooks";

/** Madness Brewing lets the Lunatic believe any Demon present in the lineup. */
export const madnessBrewingLunaticHooks: RoleHooks = {
  ...lunaticHooks,
  actsAs({ s }, queuedRole) {
    return queuedRole === "lunatic" && !s.firstNight;
  },
  onGameStart({ s, p, random, services }) {
    const demon = s.players.find(({ team }) => team === "Demon");
    if (!demon) return;
    demon.info.push(`${p.name} is the Lunatic.`);
    if (s.players.length < 7) return;

    const minionCount = s.players.filter(
      ({ team }) => team === "Minion",
    ).length;
    const fakeMinions = s.players.filter(({ id }) => id !== p.id);
    const names: string[] = [];
    for (let i = 0; i < minionCount && fakeMinions.length; i++) {
      const selected = services.pick(fakeMinions, random);
      fakeMinions.splice(fakeMinions.indexOf(selected), 1);
      names.push(selected.name);
    }
    const candidates = [
      ...services.byTeam("Townsfolk"),
      ...services.byTeam("Outsider"),
    ];
    for (let index = candidates.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [candidates[index], candidates[other]] = [
        candidates[other],
        candidates[index],
      ];
    }
    const possibleBluffs = candidates.slice(0, 3);
    p.info.push(
      `Your Minions: ${names.length ? names.join(", ") : "none"}. Possible bluffs: ${possibleBluffs
        .map((role) => services.roleMap[role].name)
        .join(", ")}.`,
    );
  },
};
