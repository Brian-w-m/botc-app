import type { RoleDefinition } from "./role-definition";
import { sharedRoleDefinition } from "./shared-role-definitions";
import { cannibal } from "./roles/cannibal";
import { fangGu } from "./roles/fang-gu";
import { marionette } from "./roles/marionette";
import { noble } from "./roles/noble";
import { oracle } from "./roles/oracle";
import { lunatic } from "./roles/lunatic";
import { seamstress } from "./roles/seamstress";
import { vigormortis } from "./roles/vigormortis";

export const madnessBrewingRoles: RoleDefinition[] = [
  noble,
  sharedRoleDefinition("librarian"),
  sharedRoleDefinition("empath"),
  sharedRoleDefinition("fortune-teller"),
  oracle,
  sharedRoleDefinition("monk"),
  sharedRoleDefinition("slayer"),
  seamstress,
  sharedRoleDefinition("soldier"),
  sharedRoleDefinition("ravenkeeper"),
  cannibal,
  sharedRoleDefinition("mayor"),
  sharedRoleDefinition("drunk"),
  lunatic,
  sharedRoleDefinition("recluse"),
  sharedRoleDefinition("saint"),
  sharedRoleDefinition("baron"),
  marionette,
  sharedRoleDefinition("poisoner"),
  sharedRoleDefinition("spy"),
  fangGu,
  sharedRoleDefinition("imp"),
  vigormortis,
];
