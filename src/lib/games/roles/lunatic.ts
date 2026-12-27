import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const lunatic: RoleDefinition = {
  id: "lunatic",
  name: "Lunatic",
  team: "Outsider",
  ability:
    "You think you are a Demon, but you are not. The Demon knows who you are & who you choose at night.",
};

function informDemon(demon: { info: string[] } | undefined, names: string[]) {
  if (!demon) return;
  demon.info = demon.info.filter(
    (line) => !line.startsWith("The Lunatic chose "),
  );
  demon.info.push(
    names.length
      ? `The Lunatic chose ${names.join(", ")}.`
      : "The Lunatic chose no one.",
  );
}

function canInformDemon(p: {
  poisoned: boolean;
  pukkaPoisoned?: boolean;
  drunkThroughDay?: number;
}) {
  return !p.poisoned && !p.pukkaPoisoned && p.drunkThroughDay === undefined;
}

export const lunaticHooks: RoleHooks = {
  onGameStart({ s, p, random, services }) {
    const demon = s.players.find(({ team }) => team === "Demon");
    if (!demon) return;
    if (p.role === "lunatic") p.role = demon.realRole;
    demon.info.push(`${p.name} is the Lunatic.`);
    if (s.players.length < 7) return;
    const count = s.players.filter(({ team }) => team === "Minion").length;
    const candidates = s.players.filter(({ id }) => id !== p.id);
    const names: string[] = [];
    for (let index = 0; index < count; index++) {
      const selected = services.pick(candidates, random);
      candidates.splice(candidates.indexOf(selected), 1);
      names.push(selected.name);
    }
    const bluffs = s.demonBluffs.map((id) => services.roleMap[id].name);
    p.info.push(
      `Your Minions: ${names.join(", ")}. Possible bluffs: ${bluffs.join(", ")}.`,
    );
  },
  shouldWake({ s, p }) {
    if (p.role === "lunatic") return false;
    if (s.firstNight) return p.role === "pukka";
    return p.role !== "zombuul" || !s.dayDeathOccurred;
  },
  nightChoiceFor({ p }) {
    const isPo = p.role === "po";
    return {
      label: p.role === "pukka" ? "Poison " : "Attack ",
      allowSelf: true,
      targetCount: p.role === "shabaloth" ? 2 : undefined,
      passLabel: isPo ? "Wait and charge" : undefined,
      canPass: ({ p }) => !p.poCharged,
      canTarget: ({ p, target }) => !p.poPendingTargets?.includes(target.id),
      onPass({ s, p }) {
        p.poCharged = true;
        if (canInformDemon(p))
          informDemon(
            s.players.find(({ team, alive }) => team === "Demon" && alive),
            [],
          );
      },
      resolve({ s, p, targets }) {
        const demon = s.players.find(
          ({ team, alive }) => team === "Demon" && alive,
        );
        if (isPo && p.poCharged) {
          const pending = (p.poPendingTargets ??= []);
          pending.push(targets[0].id);
          if (pending.length < 3) {
            s.queue.unshift({ playerId: p.id, kind: lunatic.id });
            return;
          }
          p.poCharged = false;
          delete p.poPendingTargets;
          if (canInformDemon(p))
            informDemon(
              demon,
              pending.map(
                (id) => s.players.find((player) => player.id === id)!.name,
              ),
            );
          return;
        }
        if (canInformDemon(p))
          informDemon(
            demon,
            targets.map(({ name }) => name),
          );
      },
    };
  },
};
