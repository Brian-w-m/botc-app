import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { AuthoritativeGameState } from "@/domain/game/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext } from "@/lib/rooms/context";
import { buildGameSnapshot } from "@/lib/games/snapshot";
import { createSeededRandom } from "@/lib/games/random";
import {
  botActionDueAt,
  hasBotAction,
  runNextBotAction,
  scheduleBotAction,
} from "@/lib/games/bots";
import { getRuleset } from "@/lib/games/rulesets";
import {
  chooseStorytellerInformationDecisions,
  chooseStorytellerNightDecision,
  chooseStorytellerOutcomeDecisions,
} from "@/lib/games/storyteller-decisions";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const sessionHash = getPlayerSessionHash(request);
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code))
    return NextResponse.json(
      { error: "This room code is invalid." },
      { status: 400 },
    );
  if (!sessionHash)
    return NextResponse.json(
      { error: "Join this room before advancing bot turns." },
      { status: 401 },
    );

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );
  // One round trip: room, session and game. Polled every second by the host
  // while a bot turn is pending, so this used to cost 3 queries per tick.
  const loaded = await loadRoomContext(supabase, {
    code,
    sessionHash,
    includeGame: true,
    unauthorizedMessage: "Your player session is missing, expired, or revoked.",
    logLabel: "Bot turn",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player, game } = loaded.context;
  if (!game) return NextResponse.json({ advanced: false });

  const ruleset = getRuleset(game.ruleset_id);
  if (!ruleset || ruleset.version !== game.ruleset_version)
    return NextResponse.json(
      { error: "This game’s ruleset version is not installed on the server." },
      { status: 503 },
    );
  const current: AuthoritativeGameState = {
    phase: game.phase,
    dayNumber: game.day_number,
    publicState: game.public_state,
    secretState: game.secret_state,
  };
  const dueAt = botActionDueAt(current);
  if (dueAt === null) {
    if (!hasBotAction(ruleset, current))
      return NextResponse.json({ advanced: false });
    const scheduled = scheduleBotAction(ruleset, current, Date.now() + 5000);
    const { data: commit, error: scheduleError } = await supabase.rpc(
      "commit_game_command",
      {
        p_game_id: game.id,
        p_command_id: randomUUID(),
        p_expected_version: game.version,
        p_actor_player_id: player.id,
        p_next_phase: scheduled.phase,
        p_next_day_number: scheduled.dayNumber,
        p_public_state: scheduled.publicState,
        p_secret_state: scheduled.secretState,
        p_event_type: "BOT_TURN_SCHEDULED",
        p_event_payload: { dueAt: botActionDueAt(scheduled) },
      },
    );
    if (scheduleError) {
      logSupabaseError("Bot turn scheduling failed", scheduleError);
      return NextResponse.json(
        { error: "Could not schedule the bot action." },
        { status: 500 },
      );
    }
    const scheduledCommit = Array.isArray(commit) ? commit[0] : null;
    if (!scheduledCommit?.accepted)
      return NextResponse.json(
        { advanced: false, stale: true },
        { status: 409 },
      );
    if (!scheduledCommit.duplicate)
      publishRoomVersionAfterResponse(
        supabase,
        room.id,
        scheduledCommit.current_version,
      );
    return NextResponse.json({
      advanced: false,
      scheduled: true,
      version: scheduledCommit.current_version,
    });
  }
  if (Date.now() < dueAt) return NextResponse.json({ advanced: false });

  try {
    const seed = `${game.random_seed}:${game.version}:bot-turn`;
    const planned = runNextBotAction(
      ruleset,
      current,
      createSeededRandom(seed),
    );
    if (!planned) return NextResponse.json({ advanced: false });
    const decisions = ruleset.storytellerAI
      ? await Promise.all([
          chooseStorytellerNightDecision({
            secretState: game.secret_state,
            actorId: planned.action.actorId,
            command: planned.action.command,
            roles: ruleset.storytellerAI.roles,
            rulesetName: ruleset.name ?? ruleset.id,
          }),
          chooseStorytellerInformationDecisions({
            secretState: game.secret_state,
            actorId: planned.action.actorId,
            command: planned.action.command,
            roles: ruleset.storytellerAI.roles,
            rulesetName: ruleset.name ?? ruleset.id,
          }),
          chooseStorytellerOutcomeDecisions({
            secretState: game.secret_state,
            actorId: planned.action.actorId,
            command: planned.action.command,
            rulesetName: ruleset.name ?? ruleset.id,
          }),
        ]).then(([night, information, outcome]) => ({
          ...night,
          ...information,
          ...outcome,
          ...(night?.playerInformation || information?.playerInformation
            ? {
                playerInformation: {
                  ...night?.playerInformation,
                  ...information?.playerInformation,
                },
              }
            : {}),
        }))
      : undefined;
    const result = runNextBotAction(
      ruleset,
      current,
      createSeededRandom(seed),
      decisions,
    );
    if (!result) return NextResponse.json({ advanced: false });
    const nextState = scheduleBotAction(
      ruleset,
      result.state,
      Date.now() + 5000,
    );
    const { data: commit, error: commitError } = await supabase.rpc(
      "commit_game_command",
      {
        p_game_id: game.id,
        p_command_id: randomUUID(),
        p_expected_version: game.version,
        p_actor_player_id: result.action.actorId,
        p_next_phase: nextState.phase,
        p_next_day_number: nextState.dayNumber,
        p_public_state: nextState.publicState,
        p_secret_state: nextState.secretState,
        p_event_type: result.transition.eventType,
        p_event_payload: result.transition.eventPayload,
      },
    );
    if (commitError) {
      logSupabaseError("Bot turn transaction failed", commitError);
      return NextResponse.json(
        { error: "Could not save the bot action." },
        { status: 500 },
      );
    }
    const committed = Array.isArray(commit) ? commit[0] : null;
    if (!committed?.accepted)
      return NextResponse.json(
        { advanced: false, stale: true },
        { status: 409 },
      );
    if (committed.duplicate)
      return NextResponse.json({
        advanced: true,
        version: committed.current_version,
      });
    publishRoomVersionAfterResponse(
      supabase,
      room.id,
      committed.current_version,
    );
    return NextResponse.json({
      advanced: true,
      version: committed.current_version,
      snapshot: buildGameSnapshot(
        ruleset,
        room.id,
        player,
        { ...game, version: committed.current_version },
        nextState,
      ),
    });
  } catch (cause) {
    console.error("Bot action resolution failed", cause);
    return NextResponse.json(
      { error: "The bot action could not be resolved." },
      { status: 500 },
    );
  }
}
