import { createClocktowerScript } from "./clocktower-script";
import { troubleBrewingSetupCounts } from "./trouble-brewing";
import { assassin } from "./roles/assassin";
import { chambermaid } from "./roles/chambermaid";
import { courtier } from "./roles/courtier";
import { devilsAdvocate } from "./roles/devils-advocate";
import { exorcist } from "./roles/exorcist";
import { fool } from "./roles/fool";
import { gambler } from "./roles/gambler";
import { godfather } from "./roles/godfather";
import { goon } from "./roles/goon";
import { gossip } from "./roles/gossip";
import { grandmother } from "./roles/grandmother";
import { innkeeper } from "./roles/innkeeper";
import { lunatic } from "./roles/lunatic";
import { mastermind } from "./roles/mastermind";
import { minstrel } from "./roles/minstrel";
import { moonchild } from "./roles/moonchild";
import { pacifist } from "./roles/pacifist";
import { po } from "./roles/po";
import { professor } from "./roles/professor";
import { pukka } from "./roles/pukka";
import { sailor } from "./roles/sailor";
import { shabaloth } from "./roles/shabaloth";
import { teaLady } from "./roles/tea-lady";
import { tinker } from "./roles/tinker";
import { zombuul } from "./roles/zombuul";

export const badMoonRisingRoles = [
  grandmother,
  sailor,
  chambermaid,
  exorcist,
  innkeeper,
  gambler,
  gossip,
  courtier,
  professor,
  minstrel,
  teaLady,
  pacifist,
  fool,
  goon,
  lunatic,
  tinker,
  moonchild,
  godfather,
  devilsAdvocate,
  assassin,
  mastermind,
  zombuul,
  pukka,
  shabaloth,
  po,
];

const script = createClocktowerScript({
  id: "bad-moon-rising",
  version: "1.0.0",
  name: "Bad Moon Rising",
  minPlayers: 7,
  maxPlayers: 15,
  roles: badMoonRisingRoles,
  counts: Object.fromEntries(
    Object.entries(troubleBrewingSetupCounts).filter(
      ([count]) => Number(count) >= 7,
    ),
  ),
  nightOrder: {
    first: [
      "lunatic",
      "sailor",
      "courtier",
      "godfather",
      "devils-advocate",
      "pukka",
      "grandmother",
      "chambermaid",
    ],
    other: [
      "sailor",
      "courtier",
      "innkeeper",
      "gambler",
      "devils-advocate",
      "lunatic",
      "exorcist",
      "zombuul",
      "pukka",
      "shabaloth",
      "po",
      "assassin",
      "godfather",
      "gossip",
      "professor",
      "tinker",
      "moonchild",
      "chambermaid",
    ],
  },
});

export const {
  ruleset: badMoonRising,
  isValidLineup: isValidBadMoonRisingLineup,
  generateLineupCandidates: generateBadMoonRisingLineupCandidates,
} = script;
