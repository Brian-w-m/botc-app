import type {
  GameInitializationOptions,
  GameRuleset,
} from "@/domain/game/types";

export function applyDevelopmentRoleOverride(
  ruleset: GameRuleset,
  setupOptions: GameInitializationOptions,
  playerId: string,
  roleId: string,
  playerCount: number,
  random: () => number,
) {
  const roleLineup = setupOptions.roleLineup?.includes(roleId)
    ? setupOptions.roleLineup
    : ruleset
        .generateLineupCandidates?.(playerCount, random, 256)
        .find((lineup) => lineup.includes(roleId));
  if (!roleLineup) return false;
  setupOptions.roleLineup = roleLineup;
  setupOptions.developmentRoleOverride = { playerId, roleId };
  return true;
}
