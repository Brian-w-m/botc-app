import "server-only";
import { getScriptOption } from "@/lib/games/script-options";
import { getScriptGuideData } from "@/lib/games/script-guide-data";
import type { JsonValue } from "@/domain/game/types";
import {
  getInstalledRulesets,
  getRuleset,
  TROUBLE_BREWING_RULESET_ID,
} from "@/lib/games/rulesets";

/** Shape returned by the `lobby_view_json` SQL function. */
export type LobbyViewRow = {
  room: {
    id: string;
    code: string;
    status: string;
    ruleset_id?: string;
    created_at: string;
  };
  current_player_id: string;
  players: Array<{
    id: string;
    display_name: string;
    is_host: boolean;
    is_ready: boolean;
    is_bot: boolean;
    joined_at: string;
  }>;
  game: {
    id: string;
    ruleset_id: string;
    ruleset_version: string;
    phase: string;
    day_number: number;
    version: number;
    public_state: JsonValue;
  } | null;
  history: Array<{
    id: number;
    game_number: number;
    ruleset_id: string;
    ruleset_version: string;
    day_number: number;
    winner: string | null;
    public_state: JsonValue;
    finished_at: string;
  }>;
};

/** The lobby payload the room page renders. */
export function toLobbyResponse(view: LobbyViewRow) {
  const rulesetId =
    (view.game?.phase !== "finished" && view.game?.ruleset_id) ||
    view.room.ruleset_id ||
    TROUBLE_BREWING_RULESET_ID;
  const ruleset = getRuleset(rulesetId);
  return {
    room: view.room,
    rulesetId,
    availableRulesets: getInstalledRulesets().map((item) => ({
      id: item.id,
      name: item.name ?? item.id,
      minPlayers: item.minPlayers,
      maxPlayers: item.maxPlayers,
      roles: getScriptGuideData(item.id).roles.map(({ id, name }) => ({
        id,
        name,
      })),
    })),
    players: view.players,
    currentPlayerId: view.current_player_id,
    scriptName: getScriptOption(rulesetId).name,
    rulesetAvailable: ruleset !== null,
    rulesetPlayerRange: ruleset
      ? { min: ruleset.minPlayers, max: ruleset.maxPlayers }
      : null,
    gameHistory: view.history.map((item) => ({
      id: item.id,
      gameNumber: item.game_number,
      rulesetId: item.ruleset_id,
      rulesetVersion: item.ruleset_version,
      dayNumber: item.day_number,
      winner: item.winner,
      finishedAt: item.finished_at,
      publicState: item.public_state,
    })),
    game: view.game
      ? {
          id: view.game.id,
          rulesetId: view.game.ruleset_id,
          rulesetVersion: view.game.ruleset_version,
          phase: view.game.phase,
          dayNumber: view.game.day_number,
          version: view.game.version,
          publicState: view.game.public_state,
        }
      : null,
  };
}
