import type { RoleDefinition } from "../role-definition";
import type { RoleHooks } from "./hooks";

export const marionette: RoleDefinition = {
  id: "marionette",
  name: "Marionette",
  team: "Minion",
  ability:
    "You think you are a good character, but you are not. The Demon knows who you are. [You neighbor the Demon]",
};

export const marionetteHooks: RoleHooks = {
  onGameStart({ s, p }) {
    const demon = s.players.find(({ team }) => team === "Demon");
    demon?.info.push(`${p.name} is the Marionette.`);
  },
};
