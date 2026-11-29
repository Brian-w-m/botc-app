import "server-only";
import type { AuthoritativeGameState, GameRuleset } from "@/domain/game/types";
import { hasBotAction } from "@/lib/games/bots";

/**
 * The per-player game view returned by GET /game. Command routes return the
 * same shape for the post-command state so the client can skip a refetch.
 */
export function buildGameSnapshot(
  ruleset: GameRuleset,
  roomId: string,
  player: { id: string; is_host: boolean },
  game: {
    id: string;
    ruleset_id: string;
    ruleset_version: string;
    version: number;
  },
  state: AuthoritativeGameState,
) {
  return {
    game: {
      id: game.id,
      roomId,
      rulesetId: game.ruleset_id,
      rulesetVersion: game.ruleset_version,
      phase: state.phase,
      dayNumber: state.dayNumber,
      version: game.version,
      publicState: ruleset.projectPublicState(state.secretState),
    },
    privateState: ruleset.projectPrivateState(state.secretState, player.id),
    botActionPending: hasBotAction(ruleset, state),
    currentPlayerId: player.id,
    isHost: player.is_host,
  };
}
