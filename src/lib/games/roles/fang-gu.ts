import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const fangGu: RoleDefinition = {
  id: "fang-gu",
  name: "Fang Gu",
  team: "Demon",
  outsiderAdjustment: 1,
  ability:
    "Each night*, choose a player: they die. The 1st Outsider this kills becomes an evil Fang Gu & you die instead. [+1 Outsider]",
  repeat: true,
};

export const fangGuHooks: RoleHooks = {
  nightChoice: {
    label: "Choose to kill ",
    allowSelf: true,
    resolve({ s, p, targets, random, storytellerDecisions, services }) {
      const [target] = targets;
      s.nightPicks[p.id] = [target.id];
      if (!services.abilityWorks(p)) return;
      if (target.alive && target.team === "Outsider" && !s.fangGuJumped) {
        if (services.protectedFromDemon(s, target)) return;
        p.alive = false;
        s.nightDeaths.push(p.name);
        target.realRole = "fang-gu";
        target.role = "fang-gu";
        target.team = "Demon";
        s.fangGuJumped = true;
        const lunatic = s.players.find(
          (player) => player.realRole === "lunatic",
        );
        target.info.push(
          `You are now the Fang Gu.${lunatic ? ` The Lunatic is ${lunatic.name}.` : ""}`,
        );
        return;
      }
      services.kill(s, target, "demon", random, storytellerDecisions);
    },
  },
};
