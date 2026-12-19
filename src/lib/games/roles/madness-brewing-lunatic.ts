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
    const goodCharacters = [
      ...services.byTeam("Townsfolk"),
      ...services.byTeam("Outsider"),
    ].filter((id) => id !== "lunatic" && id !== "drunk");
    const inPlay = new Set(
      s.players.map((player) =>
        player.realRole === "drunk" ? player.role : player.realRole,
      ),
    );
    const shuffle = (values: string[]) => {
      for (let index = values.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [values[index], values[other]] = [values[other], values[index]];
      }
      return values;
    };
    const possibleBluffs = [
      ...shuffle(goodCharacters.filter((id) => inPlay.has(id))).slice(0, 2),
      ...shuffle(goodCharacters.filter((id) => !inPlay.has(id))).slice(0, 1),
    ];
    const selected = new Set(possibleBluffs);
    possibleBluffs.push(
      ...shuffle(goodCharacters.filter((id) => !selected.has(id))).slice(
        0,
        3 - possibleBluffs.length,
      ),
    );
    p.info.push(
      `Your Minions: ${names.length ? names.join(", ") : "none"}. Possible bluffs: ${possibleBluffs
        .map((role) => services.roleMap[role].name)
        .join(", ")}.`,
    );
  },
};
