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
import { chambermaidHooks } from "./chambermaid";
import { devilsAdvocateHooks } from "./devils-advocate";
import { foolHooks } from "./fool";
import { teaLadyHooks } from "./tea-lady";
import { assassinHooks } from "./assassin";
import { exorcistHooks } from "./exorcist";
import { grandmotherHooks } from "./grandmother";
import { sailorHooks } from "./sailor";
import { innkeeperHooks } from "./innkeeper";
import { minstrelHooks } from "./minstrel";
import { professorHooks } from "./professor";
import { shabalothHooks } from "./shabaloth";
import { gamblerHooks } from "./gambler";
import { courtierHooks } from "./courtier";
import { poHooks } from "./po";
import { pacifistHooks } from "./pacifist";
import { tinkerHooks } from "./tinker";
import { mastermindHooks } from "./mastermind";
import { godfatherHooks } from "./godfather";
import { goonHooks } from "./goon";
import { pukkaHooks } from "./pukka";
import { zombuulHooks } from "./zombuul";
import { lunaticHooks } from "./lunatic";
import { moonchildHooks } from "./moonchild";
import { gossipHooks } from "./gossip";
import { nobleHooks } from "./noble";
import { oracleHooks } from "./oracle";
import { seamstressHooks } from "./seamstress";
import { cannibalHooks } from "./cannibal";
import { fangGuHooks } from "./fang-gu";
import { vigormortisHooks } from "./vigormortis";
import { marionetteHooks } from "./marionette";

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
  ["chambermaid", chambermaidHooks],
  ["devils-advocate", devilsAdvocateHooks],
  ["fool", foolHooks],
  ["tea-lady", teaLadyHooks],
  ["assassin", assassinHooks],
  ["exorcist", exorcistHooks],
  ["grandmother", grandmotherHooks],
  ["sailor", sailorHooks],
  ["innkeeper", innkeeperHooks],
  ["minstrel", minstrelHooks],
  ["professor", professorHooks],
  ["shabaloth", shabalothHooks],
  ["gambler", gamblerHooks],
  ["courtier", courtierHooks],
  ["po", poHooks],
  ["pacifist", pacifistHooks],
  ["tinker", tinkerHooks],
  ["mastermind", mastermindHooks],
  ["godfather", godfatherHooks],
  ["goon", goonHooks],
  ["pukka", pukkaHooks],
  ["zombuul", zombuulHooks],
  ["lunatic", lunaticHooks],
  ["moonchild", moonchildHooks],
  ["gossip", gossipHooks],
  ["noble", nobleHooks],
  ["oracle", oracleHooks],
  ["seamstress", seamstressHooks],
  ["cannibal", cannibalHooks],
  ["fang-gu", fangGuHooks],
  ["vigormortis", vigormortisHooks],
  ["marionette", marionetteHooks],
  ["virgin", virginHooks],
]);
