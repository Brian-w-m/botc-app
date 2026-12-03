import type { GameRuleset } from "@/domain/game/types";
import { badMoonRising } from "@/lib/games/bad-moon-rising";
import { madnessBrewing } from "@/lib/games/madness-brewing";
import { troubleBrewing } from "@/lib/games/trouble-brewing";

export const installedRulesets: GameRuleset[] = [
  troubleBrewing,
  badMoonRising,
  madnessBrewing,
];
