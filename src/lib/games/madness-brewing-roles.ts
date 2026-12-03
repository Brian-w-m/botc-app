import type { RoleDefinition } from "./role-definition";
import { sharedRoleDefinition } from "./shared-role-definitions";
import { cannibal } from "./roles/cannibal";
import { fangGu } from "./roles/fang-gu";
import { marionette } from "./roles/marionette";
import { noble } from "./roles/noble";
import { oracle } from "./roles/oracle";
import { seamstress } from "./roles/seamstress";
import { vigormortis } from "./roles/vigormortis";

export const madnessBrewingRoles: RoleDefinition[] = [
  noble,
  sharedRoleDefinition("librarian", "madness-brewing"),
  sharedRoleDefinition("empath", "madness-brewing"),
  sharedRoleDefinition("fortune-teller", "madness-brewing"),
  oracle,
  sharedRoleDefinition("monk", "madness-brewing"),
  sharedRoleDefinition("slayer", "madness-brewing"),
  seamstress,
  sharedRoleDefinition("soldier", "madness-brewing"),
  sharedRoleDefinition("ravenkeeper", "madness-brewing"),
  cannibal,
  sharedRoleDefinition("mayor", "madness-brewing"),
  sharedRoleDefinition("drunk", "madness-brewing"),
  {
    id: "lunatic",
    name: "Lunatic",
    team: "Outsider",
    ability:
      "You think you are a Demon, but you are not. The Demon knows who you are & who you choose at night.",
  },
  sharedRoleDefinition("recluse", "madness-brewing"),
  sharedRoleDefinition("saint", "madness-brewing"),
  sharedRoleDefinition("baron", "madness-brewing"),
  marionette,
  sharedRoleDefinition("poisoner", "madness-brewing"),
  sharedRoleDefinition("spy", "madness-brewing"),
  fangGu,
  sharedRoleDefinition("imp", "madness-brewing"),
  vigormortis,
];
