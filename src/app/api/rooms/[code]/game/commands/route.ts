import { NextResponse } from "next/server";
import { z } from "zod";
import type { AuthoritativeGameState, GameCommand } from "@/domain/game/types";
import { GameCommandError } from "@/domain/game/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayerSessionHash, logSupabaseError } from "@/lib/rooms/session";
import { loadRoomContext, type ContextGame } from "@/lib/rooms/context";
import { createSeededRandom } from "@/lib/games/random";
import { getRuleset } from "@/lib/games/rulesets";
import { buildGameSnapshot } from "@/lib/games/snapshot";
import { publishRoomVersionAfterResponse } from "@/lib/rooms/realtime";
import { scheduleBotAction } from "@/lib/games/bots";
import {
  chooseGossipStatementTruth,
  chooseStorytellerInformationDecisions,
  chooseStorytellerNightDecision,
  chooseStorytellerOutcomeDecisions,
} from "@/lib/games/storyteller-decisions";

const commandSchema = z.object({
  commandId: z.string().uuid(),
  expectedVersion: z.number().int().nonnegative(),
  command: z
    .record(z.string(), z.unknown())
    .refine((value) => typeof value.type === "string"),
});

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
      { error: "Join this room before sending a game action." },
      { status: 401 },
    );
  if (Number(request.headers.get("content-length") ?? "0") > 16_384) {
    return NextResponse.json(
      { error: "The game command is too large." },
      { status: 413 },
    );
  }
  const parsed = commandSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: "The game command is invalid." },
      { status: 400 },
    );

  const supabase = createAdminClient();
  if (!supabase)
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );
  // One round trip: rate limit, room, session, game and idempotency check.
  const loaded = await loadRoomContext(supabase, {
    code,
    sessionHash,
    includeGame: true,
    commandId: parsed.data.commandId,
    rateLimit: {
      request,
      scope: "game-command",
      limit: 120,
      windowSeconds: 60,
      message: "Too many game actions. Try again shortly.",
    },
    unauthorizedMessage: "Your player session is missing, expired, or revoked.",
    logLabel: "Game command",
  });
  if (!loaded.ok) return loaded.response;
  const { room, player, game: initialGame, commandSeen } = loaded.context;
  if (!initialGame)
    return NextResponse.json(
      { error: "This room has no game in progress." },
      { status: 409 },
    );
  if (commandSeen)
    return NextResponse.json({ version: initialGame.version, duplicate: true });

  const ruleset = getRuleset(initialGame.ruleset_id);
  if (!ruleset || ruleset.version !== initialGame.ruleset_version) {
    return NextResponse.json(
      { error: "This game’s ruleset version is not installed on the server." },
      { status: 503 },
    );
  }

  const command = parsed.data.command as GameCommand;
  const retryableVote =
    command.type === "VOTE" && typeof command.nomineeId === "string";
  const retryableAdvance =
    command.type === "ADVANCE_VOTE" &&
    typeof command.nomineeId === "string" &&
    typeof command.playerId === "string";
  const retryableNominationStage =
    command.type === "ADVANCE_NOMINATION" &&
    typeof command.nomineeId === "string" &&
    typeof command.stage === "string";
  let game: ContextGame = initialGame;

  for (let attempt = 0; attempt < 6; attempt++) {
    const secret = game.secret_state as {
      currentNominee?: string | null;
      currentVoterId?: string | null;
      nominationStage?: string | null;
    };
    if (game.version !== parsed.data.expectedVersion) {
      if (retryableVote && secret.currentNominee === command.nomineeId) {
        // Vote choices are independent; reapply them to the latest nomination state.
      } else if (
        retryableAdvance &&
        secret.currentNominee === command.nomineeId &&
        secret.currentVoterId !== command.playerId
      ) {
        return NextResponse.json({ version: game.version, superseded: true });
      } else if (
        retryableAdvance &&
        secret.currentNominee === command.nomineeId &&
        secret.currentVoterId === command.playerId
      ) {
        // A vote changed the row while this same timed seat was waiting. Retry against it.
      } else if (
        retryableNominationStage &&
        secret.currentNominee === command.nomineeId &&
        secret.nominationStage === command.stage
      ) {
        // Concurrent clients may request the same expired stage transition; retry it against this version.
      } else if (
        retryableNominationStage &&
        secret.currentNominee === command.nomineeId
      ) {
        return NextResponse.json({ version: game.version, superseded: true });
      } else {
        return NextResponse.json(
          {
            error: "The game changed. Your action may no longer be available.",
            currentVersion: game.version,
          },
          { status: 409 },
        );
      }
    }

    if (retryableVote && secret.currentNominee !== command.nomineeId) {
      return NextResponse.json(
        {
          error: "That nomination has already moved on.",
          currentVersion: game.version,
        },
        { status: 409 },
      );
    }
    if (
      retryableAdvance &&
      (secret.currentNominee !== command.nomineeId ||
        secret.currentVoterId !== command.playerId)
    ) {
      return NextResponse.json({ version: game.version, superseded: true });
    }
    if (
      retryableNominationStage &&
      (secret.currentNominee !== command.nomineeId ||
        secret.nominationStage !== command.stage)
    ) {
      return NextResponse.json({ version: game.version, superseded: true });
    }

    let transition;
    try {
      const [nightChoice, outcomeDecisions, playerInformation, gossipDecision] =
        await Promise.all([
          ruleset.storytellerAI
            ? chooseStorytellerNightDecision({
                secretState: game.secret_state,
                actorId: player.id,
                command,
                roles: ruleset.storytellerAI.roles,
                rulesetName: ruleset.name ?? ruleset.id,
              })
            : undefined,
          ruleset.storytellerAI
            ? chooseStorytellerOutcomeDecisions({
                secretState: game.secret_state,
                actorId: player.id,
                command,
                rulesetName: ruleset.name ?? ruleset.id,
              })
            : undefined,
          ruleset.storytellerAI
            ? chooseStorytellerInformationDecisions({
                secretState: game.secret_state,
                actorId: player.id,
                command,
                roles: ruleset.storytellerAI.roles,
                rulesetName: ruleset.name ?? ruleset.id,
              })
            : undefined,
          command.type === "DAY_ROLE_CLAIM" &&
          command.roleId === "gossip" &&
          game.phase === "day" &&
          typeof command.statementText === "string" &&
          command.statementText.trim().length > 0 &&
          command.statementText.trim().length <= 500 &&
          (
            game.secret_state as {
              players?: Array<{
                id: string;
                realRole: string;
                publicClaimDays?: Record<string, number>;
              }>;
            }
          ).players?.some(
            (candidate) =>
              candidate.id === player.id &&
              candidate.realRole === "gossip" &&
              candidate.publicClaimDays?.gossip !==
                (game.secret_state as { day?: number }).day,
          )
            ? chooseGossipStatementTruth({
                secretState: game.secret_state,
                statement: command.statementText,
              })
            : undefined,
        ]);
      const storytellerDecisions = {
        ...nightChoice,
        ...playerInformation,
        ...outcomeDecisions,
        ...gossipDecision,
        ...(nightChoice?.playerInformation ||
        playerInformation?.playerInformation
          ? {
              playerInformation: {
                ...nightChoice?.playerInformation,
                ...playerInformation?.playerInformation,
              },
            }
          : {}),
      };
      transition = ruleset.applyCommand(
        {
          phase: game.phase,
          dayNumber: game.day_number,
          publicState: game.public_state,
          secretState: game.secret_state,
        } as AuthoritativeGameState,
        {
          id: player.id,
          displayName: player.display_name,
          isHost: player.is_host,
        },
        command,
        createSeededRandom(
          `${game.random_seed}:${game.version}:${parsed.data.commandId}`,
        ),
        storytellerDecisions,
      );
      transition = {
        ...transition,
        state: scheduleBotAction(ruleset, transition.state, Date.now() + 5000),
      };
    } catch (cause) {
      if (cause instanceof GameCommandError) {
        if (
          (retryableAdvance && cause.code === "VOTE_TIMER_ACTIVE") ||
          (retryableNominationStage && cause.code === "NOMINATION_TIMER_ACTIVE")
        ) {
          return NextResponse.json({ version: game.version, pending: true });
        }
        return NextResponse.json(
          { error: cause.message, code: cause.code },
          { status: 400 },
        );
      }
      console.error("Ruleset command resolution failed", cause);
      return NextResponse.json(
        { error: "The game action could not be resolved." },
        { status: 500 },
      );
    }

    const { data: commit, error: commitError } = await supabase.rpc(
      "commit_game_command",
      {
        p_game_id: game.id,
        p_command_id: parsed.data.commandId,
        p_expected_version: game.version,
        p_actor_player_id: player.id,
        p_next_phase: transition.state.phase,
        p_next_day_number: transition.state.dayNumber,
        p_public_state: transition.state.publicState,
        p_secret_state: transition.state.secretState,
        p_event_type: transition.eventType,
        p_event_payload: transition.eventPayload,
      },
    );
    if (commitError) {
      logSupabaseError("Game command transaction failed", commitError);
      return NextResponse.json(
        { error: "Could not save the game action." },
        { status: 500 },
      );
    }
    const result = Array.isArray(commit) ? commit[0] : null;
    if (!result)
      return NextResponse.json(
        { error: "The server did not confirm the game action." },
        { status: 500 },
      );
    if (result.accepted) {
      if (result.duplicate)
        return NextResponse.json({
          version: result.current_version,
          duplicate: true,
        });
      publishRoomVersionAfterResponse(
        supabase,
        room.id,
        result.current_version,
      );
      // Include the actor's post-command view so the client can skip a refetch.
      return NextResponse.json({
        version: result.current_version,
        duplicate: false,
        snapshot: buildGameSnapshot(
          ruleset,
          room.id,
          player,
          { ...game, version: result.current_version },
          transition.state,
        ),
      });
    }

    if (!retryableVote && !retryableAdvance && !retryableNominationStage) {
      return NextResponse.json(
        {
          error: "The game changed. Refresh before trying that action again.",
          currentVersion: result.current_version,
        },
        { status: 409 },
      );
    }

    const { data: latest, error: latestError } = await supabase
      .from("games")
      .select(
        "id, ruleset_id, ruleset_version, phase, day_number, version, public_state, secret_state, random_seed",
      )
      .eq("id", game.id)
      .maybeSingle();
    if (latestError) {
      logSupabaseError(
        "Game lookup while retrying a concurrent command failed",
        latestError,
      );
      return NextResponse.json(
        { error: "Could not refresh the game after a concurrent action." },
        { status: 500 },
      );
    }
    if (!latest)
      return NextResponse.json(
        { error: "This game no longer exists." },
        { status: 409 },
      );
    game = latest;
  }

  return NextResponse.json(
    {
      error:
        "The vote changed several times. Please check the latest vote state.",
      currentVersion: game.version,
    },
    { status: 409 },
  );
}
