import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const imp: RoleDefinition = {
  id: "imp",
  name: "Imp",
  team: "Demon",
  ability:
    "Each night choose a player to kill. You may choose yourself to pass the Demon role to a Minion.",
  repeat: true,
};

export const impHooks: RoleHooks = {
  nightChoice: {
    label: "Choose to kill ",
    allowSelf: true,
    resolve({
      s,
      p,
      targets,
      random,
      storytellerDecisions,
      services: { alive, kill, abilityWorks, protectedFromDemon },
    }) {
      const [target] = targets;
      s.nightPicks[p.id] = [target.id];
      if (abilityWorks(p)) {
        if (target.id === p.id) {
          if (protectedFromDemon(s, target)) return;
          const sw = s.players.find(
            (x) => x.realRole === "scarlet-woman" && x.alive && abilityWorks(x),
          );
          const next =
            alive(s).length >= 5 && sw
              ? sw
              : s.players.find((x) => x.team === "Minion" && x.alive);
          p.alive = false;
          s.nightDeaths.push(p.name);
          if (next) {
            next.realRole = "imp";
            next.role = "imp";
            next.team = "Demon";
            s.newDemonIds.push(next.id);
            s.queue.unshift({ playerId: next.id, kind: "new-imp-info" });
          } else {
            s.winner = "Good";
            s.endReason = "The Imp died without a successor. Good wins.";
            s.phase = "finished";
            s.notices.push(`${p.name} died during the night.`);
          }
        } else kill(s, target, "demon", random, storytellerDecisions);
      }
    },
  },
};
