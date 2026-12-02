import type { RoleHooks } from "./hooks";
import { washerwomanHooks } from "./washerwoman";
import { librarianHooks } from "./librarian";
import { investigatorHooks } from "./investigator";
import { chefHooks } from "./chef";
import { empathHooks } from "./empath";
import { undertakerHooks } from "./undertaker";
import { spyHooks } from "./spy";
import { fortuneTellerHooks } from "./fortune-teller";
import { ravenkeeperHooks } from "./ravenkeeper";
import { poisonerHooks } from "./poisoner";
import { impHooks } from "./imp";
import { monkHooks } from "./monk";
import { butlerHooks } from "./butler";
import { soldierHooks } from "./soldier";

import { virginHooks } from "./virgin";

export const roleHooks = new Map<string, RoleHooks>([
  ["washerwoman", washerwomanHooks],
  ["librarian", librarianHooks],
  ["investigator", investigatorHooks],
  ["chef", chefHooks],
  ["empath", empathHooks],
  ["undertaker", undertakerHooks],
  ["spy", spyHooks],
  ["fortune-teller", fortuneTellerHooks],
  ["ravenkeeper", ravenkeeperHooks],
  ["poisoner", poisonerHooks],
  ["imp", impHooks],
  ["monk", monkHooks],
  ["butler", butlerHooks],
  ["soldier", soldierHooks],
  ["virgin", virginHooks],
]);
