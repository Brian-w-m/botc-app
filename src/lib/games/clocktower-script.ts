import type {
  AuthoritativeGameState,
  GameCommand,
  GameInitializationOptions,
  GameRuleset,
  GameTransition,
  JsonValue,
  PlayerPrivateView,
  PublicGameView,
  StorytellerDecisionOverrides,
} from "@/domain/game/types";
import { GameCommandError } from "@/domain/game/types";

import type {
  ClocktowerPlayer as P,
  ClocktowerState as S,
  ClocktowerNightTask as Task,
} from "./clocktower-state";
import {
  abilityWorks as baseAbilityWorks,
  alignmentOf,
  maxAdjacentEvilPairs,
  refreshPukkaPoison,
  registersAlive,
} from "./clocktower-state";
import { roleHooks as builtInRoleHooks } from "./roles";
import type {
  DeathCause,
  NightChoice,
  RoleHooks,
  RoleServices,
} from "./roles/hooks";
import type { RoleDefinition, Team } from "./role-definition";

type ScriptDefinition = Pick<
  GameRuleset,
  "id" | "version" | "minPlayers" | "maxPlayers"
> & {
  name: string;
  roles: readonly RoleDefinition[];
  counts: Record<number, [number, number, number, number]>;
  nightOrder: { first: readonly string[]; other: readonly string[] };
  roleHooks?: Readonly<Record<string, RoleHooks>>;
  apparentRole?: (state: S, player: P) => string;
  initializePlayer?: (
    player: P,
    state: S,
    random: () => number,
    options?: GameInitializationOptions,
  ) => void;
  afterSetup?: (
    state: S,
    random: () => number,
    options?: GameInitializationOptions,
  ) => void;
  hasMayorAbility?: (state: S, player: P) => boolean;
  hiddenMinionRoles?: readonly string[];
  lineupIsValid?: (playerCount: number, lineup: readonly string[]) => boolean;
  abilityWorks?: (player: P) => boolean;
  suggestedLineups?: Record<number, readonly (readonly string[])[]>;
};

export function createClocktowerScript({
  id,
  version,
  minPlayers,
  maxPlayers,
  name,
  roles,
  counts,
  nightOrder,
  roleHooks: scriptRoleHooks = {},
  apparentRole: scriptApparentRole,
  initializePlayer,
  afterSetup,
  hasMayorAbility = (_s, p) => p.realRole === "mayor",
  hiddenMinionRoles = [],
  lineupIsValid = () => true,
  abilityWorks: scriptAbilityWorks,
  suggestedLineups = {},
}: ScriptDefinition) {
  const roleHooks = new Map([
    ...builtInRoleHooks,
    ...Object.entries(scriptRoleHooks),
  ]);
  const roleMap = Object.fromEntries(roles.map((r) => [r.id, r])) as Record<
    string,
    RoleDefinition
  >;
  const byTeam = (team: Team) =>
    roles.filter((r) => r.team === team).map((r) => r.id);
  const abilityWorks = (player: P) =>
    scriptAbilityWorks?.(player) ?? baseAbilityWorks(player);
  const outsiderAdjustments = (lineup: readonly string[]) =>
    lineup.reduce<number[]>(
      (totals, id) => {
        const adjustment = roleMap[id].outsiderAdjustment ?? 0;
        const options =
          typeof adjustment === "number" ? [adjustment] : adjustment;
        return [
          ...new Set(
            totals.flatMap((total) => options.map((option) => total + option)),
          ),
        ];
      },
      [0],
    );
  const chooseOutsiderAdjustment = (
    lineup: readonly string[],
    townsfolk: number,
    outsiders: number,
    random: () => number,
  ) => {
    const options = outsiderAdjustments(lineup).filter(
      (adjustment) =>
        townsfolk - adjustment >= 0 &&
        townsfolk - adjustment <= byTeam("Townsfolk").length &&
        outsiders + adjustment >= 0 &&
        outsiders + adjustment <= byTeam("Outsider").length,
    );
    return options.length > 1 ? pick(options, random) : options[0];
  };
  const selectDemons = (random: () => number, count: number) => {
    const demons = byTeam("Demon");
    return demons.length === count
      ? demons
      : shuffle(demons, random).slice(0, count);
  };
  const shuffle = <T>(values: T[], r: () => number) => {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };

  function canonicalLineup(lineup: string[]) {
    return [...lineup].sort().join(",");
  }

  function isValidLineup(playerCount: number, lineup: string[]) {
    const setup = counts[playerCount];
    if (
      !setup ||
      lineup.length !== playerCount ||
      new Set(lineup).size !== lineup.length
    ) {
      return false;
    }
    if (
      lineup.some((id) => !Object.hasOwn(roleMap, id)) ||
      !lineupIsValid(playerCount, lineup)
    )
      return false;

    const [townsfolkCount, outsiderCount, minionCount, demonCount] = setup;

    const actualCounts = {
      Townsfolk: lineup.filter((id) => roleMap[id].team === "Townsfolk").length,
      Outsider: lineup.filter((id) => roleMap[id].team === "Outsider").length,
      Minion: lineup.filter((id) => roleMap[id].team === "Minion").length,
      Demon: lineup.filter((id) => roleMap[id].team === "Demon").length,
    };

    return (
      outsiderAdjustments(lineup).some(
        (adjustment) =>
          actualCounts.Townsfolk === townsfolkCount - adjustment &&
          actualCounts.Outsider === outsiderCount + adjustment,
      ) &&
      actualCounts.Minion === minionCount &&
      actualCounts.Demon === demonCount
    );
  }

  function generateLineupCandidates(
    playerCount: number,
    random: () => number,
    desiredCount = 32,
    excludedLineups: string[][] = [],
  ) {
    const setup = counts[playerCount];
    if (!setup)
      throw new Error(`${name} supports ${minPlayers}–${maxPlayers} players.`);
    const excluded = new Set(excludedLineups.map(canonicalLineup));
    const candidates = new Map<string, string[]>();
    const add = (lineup: string[]) => {
      const key = canonicalLineup(lineup);
      if (isValidLineup(playerCount, lineup) && !excluded.has(key)) {
        candidates.set(key, lineup);
      }
    };

    for (const lineup of suggestedLineups[playerCount] ?? []) add([...lineup]);

    const [baseTownsfolk, baseOutsiders, minionCount] = setup;
    const townsfolkRoles = byTeam("Townsfolk");
    const outsiderRoles = byTeam("Outsider");
    const minionRoles = byTeam("Minion");
    let attempts = 0;
    while (candidates.size < desiredCount && attempts < desiredCount * 100) {
      attempts++;
      const minions = shuffle(minionRoles, random).slice(0, minionCount);
      let demons = selectDemons(random, setup[3]);
      if (setup[3] === 1) {
        const represented = new Set(
          [...candidates.values()].map((lineup) =>
            lineup.find((id) => roleMap[id].team === "Demon"),
          ),
        );
        const missing = byTeam("Demon").filter((id) => !represented.has(id));
        if (missing.length) demons = [pick(missing, random)];
      }
      const adjustment = chooseOutsiderAdjustment(
        [...minions, ...demons],
        baseTownsfolk,
        baseOutsiders,
        random,
      );
      if (adjustment === undefined) continue;
      const townCount = baseTownsfolk - adjustment;
      const outsiderCount = baseOutsiders + adjustment;
      if (
        townCount < 0 ||
        outsiderCount < 0 ||
        outsiderCount > outsiderRoles.length
      )
        continue;
      add([
        ...shuffle(townsfolkRoles, random).slice(0, townCount),
        ...shuffle(outsiderRoles, random).slice(0, outsiderCount),
        ...minions,
        ...demons,
      ]);
    }

    return [...candidates.values()];
  }

  const makePublic = (s: S): PublicGameView => {
    const storedNominationStage =
      s.nominationStage ?? (s.currentNominee ? "voting" : null);
    const nominationStage = !s.currentNominee
      ? null
      : storedNominationStage === "voting"
        ? "voting"
        : storedNominationStage === "vote-countdown"
          ? "vote-countdown"
          : "accusation-defense";
    const isPubliclyAlive = (p: P) =>
      s.phase === "night"
        ? (s.nightPublicAliveIds?.includes(p.id) ??
          (registersAlive(p) || s.nightDeaths.includes(p.name)))
        : registersAlive(p);
    const publicLivingCount =
      s.phase === "night" && s.nightPublicAliveIds
        ? s.nightPublicAliveIds.length
        : s.players.filter(isPubliclyAlive).length;
    const currentVoterId = nextVotePlayerId(s);
    return {
      headline: s.winner
        ? `${s.winner} wins`
        : s.phase === "night"
          ? s.day === 0
            ? "The first night begins"
            : `Night ${s.day + 1} falls`
          : `Day ${s.day}: discuss, nominate, and vote`,
      aiEnabled: s.aiEnabled === true,
      dayStage: s.phase === "day" ? (s.dayStage ?? "nominations") : null,
      nominationStage: s.phase === "day" ? nominationStage : null,
      nominationEndsAt:
        s.phase === "day" && s.currentNominee ? s.nominationEndsAt : null,
      highlightedPlayerId:
        nominationStage === "vote-countdown"
          ? s.currentNominee
          : nominationStage === "voting"
            ? currentVoterId
            : null,
      discussionEndsAt:
        s.phase === "day" && s.dayStage === "discussion"
          ? s.discussionEndsAt
          : null,
      voteTurnEndsAt:
        s.phase === "day" &&
        s.currentNominee &&
        (s.nominationStage ?? "voting") === "voting"
          ? (s.voteTurnEndsAt ?? 0)
          : null,
      players: bySeatingOrder(s).map((p) => ({
        id: p.id,
        displayName: p.name,
        alive: isPubliclyAlive(p),
        hasGhostVote: p.ghostVote,
        isBot: p.isBot,
        avatar: p.avatar,
      })),
      livingPlayerCount: publicLivingCount,
      votesRequiredForBlock: Math.ceil(publicLivingCount / 2),
      votesRequiredToLead: Math.max(
        Math.ceil(publicLivingCount / 2),
        s.executionBlockVotes + 1,
      ),
      ...(s.phase === "finished" && s.endReason
        ? { endReason: s.endReason }
        : {}),
      currentNomination: s.currentNominee
        ? {
            nomineeId: s.currentNominee,
            nomineeName:
              s.players.find((p) => p.id === s.currentNominee)?.name ?? "",
            nominatorName:
              s.players.find((p) => p.id === s.nominationCursor)?.name ?? "",
            votesFor: Object.values(s.votes).filter(Boolean).length,
            voteOrderPlayerIds: voteOrder(s),
            votesLocked: voteOrder(s)
              .slice(0, s.voteCursor ?? 0)
              .filter((id) => s.votes[id] === true).length,
            eligibleSeats: voteOrder(s).length,
            seatsPassed: s.voteCursor ?? 0,
            ballots: Object.entries(s.votes)
              .filter(([, vote]) => vote)
              .map(([playerId]) => ({
                playerId,
                displayName:
                  s.players.find((p) => p.id === playerId)?.name ?? "",
                vote: true,
              })),
          }
        : null,
      currentVoter:
        (s.nominationStage ?? (s.currentNominee ? "voting" : null)) ===
          "voting" && currentVoterId
          ? {
              playerId: currentVoterId,
              displayName:
                s.players.find((p) => p.id === currentVoterId)?.name ?? "",
            }
          : null,
      executionBlock: s.executionBlock
        ? {
            nomineeId: s.executionBlock,
            nomineeName:
              s.players.find((p) => p.id === s.executionBlock)?.name ?? "",
            votes: s.executionBlockVotes,
          }
        : null,
      executionBlockTied: s.executionBlockTied,
      notices: s.notices.filter(
        (notice) =>
          !/\bvoted (yes|no) on\b/i.test(notice) &&
          !/^The accusation ends\. The nominee has one minute to defend\.$|^The defence ends\. Voting begins after the five-second countdown\.$|^The vote sweep begins with the nominee and proceeds clockwise\.$/.test(
            notice,
          ),
      ),
      ...(s.phase === "finished"
        ? {
            revealedRoles: bySeatingOrder(s).map((p) => ({
              playerId: p.id,
              displayName: p.name,
              roleName: roleMap[p.realRole].name,
              team: p.team,
              alive: p.alive,
              ...(p.role !== p.realRole
                ? { believedAs: roleMap[p.role].name }
                : {}),
            })),
          }
        : {}),
    };
  };
  const state = (s: S): AuthoritativeGameState => ({
    phase: s.phase,
    dayNumber: s.day,
    publicState: makePublic(s) as unknown as JsonValue,
    secretState: s as unknown as JsonValue,
  });
  function fail(code: string, msg: string): never {
    throw new GameCommandError(code, msg);
  }
  const pick = <T>(arr: readonly T[], r: () => number) =>
    arr[Math.floor(r() * arr.length)];
  const alive = (s: S) => s.players.filter(registersAlive);
  const bySeatingOrder = (s: S) =>
    s.order
      .map((id) => s.players.find((p) => p.id === id))
      .filter((p): p is P => Boolean(p));
  function voteOrder(s: S) {
    if (s.voteOrder?.length) return s.voteOrder;
    if (!s.currentNominee) return [];
    const nomineeSeat = s.order.indexOf(s.currentNominee);
    return s.order
      .slice(nomineeSeat + 1)
      .concat(s.order.slice(0, nomineeSeat + 1));
  }
  function voteChoices(s: S) {
    return (
      s.voteChoices ??
      Object.fromEntries(
        Object.entries(s.votes ?? {}).map(([id, vote]) => [
          id,
          vote ? "yes" : "no",
        ]),
      )
    );
  }
  function nextVotePlayerId(s: S) {
    if (s.currentVoterId) return s.currentVoterId;
    return (
      voteOrder(s).find((id, index) => {
        const voter = s.players.find((player) => player.id === id);
        return Boolean(
          index >= (s.voteCursor ?? 0) &&
          voter &&
          !Object.hasOwn(voteChoices(s), id) &&
          (registersAlive(voter) || voter.ghostVote),
        );
      }) ?? null
    );
  }
  function advanceVoteCursor(s: S) {
    const order = voteOrder(s);
    s.voteCursor ??= 0;
    while (s.voteCursor < order.length) {
      const id = order[s.voteCursor];
      const voter = s.players.find((player) => player.id === id);
      if (!voter || (!registersAlive(voter) && !voter.ghostVote)) {
        s.voteCursor++;
        continue;
      }
      s.currentVoterId = id;
      return;
    }
    s.currentVoterId = null;
  }
  function settleVote(s: S, targetId: string) {
    const target = s.players.find((player) => player.id === targetId);
    if (!target) return;
    const yes = Object.values(s.votes).filter(Boolean).length;
    const threshold = Math.ceil(alive(s).length / 2);
    s.nominationResults.push({ nomineeId: target.id, votes: yes });
    const qualifying = s.nominationResults.filter(
      (result) => result.votes >= threshold,
    );
    const highest = qualifying.reduce(
      (max, result) => Math.max(max, result.votes),
      0,
    );
    const leaders = qualifying.filter((result) => result.votes === highest);
    s.executionBlockVotes = highest;
    s.executionBlockTied = leaders.length > 1;
    s.executionBlock = leaders.length === 1 ? leaders[0].nomineeId : null;
    if (!registersAlive(target) && !roleMap.zombuul)
      s.notices.push(`${target.name} is already dead and cannot be executed.`);
    else if (yes < threshold)
      s.notices.push(
        `${target.name} received ${yes} votes; ${threshold} are needed to get on the block.`,
      );
    else if (s.executionBlockTied)
      s.notices.push(
        `The vote is tied at ${highest}. No one is currently on the block.`,
      );
    else {
      const nominee = s.players.find(
        (player) => player.id === s.executionBlock,
      )!;
      s.notices.push(`${nominee.name} is on the block with ${highest} votes.`);
    }
    s.currentNominee = null;
    s.nominationStage = null;
    s.nominationEndsAt = null;
    s.currentVoterId = null;
    s.votes = {};
    s.voteChoices = {};
    s.voteOrder = [];
    s.voteCursor = 0;
    s.voteTurnEndsAt = null;
    s.botVotesDecided = [];
  }
  const neighbors = (s: S, p: P): [P, P] => {
    const ix = s.order.indexOf(p.id);
    const find = (direction: 1 | -1) => {
      for (let d = 1; d < s.order.length; d++) {
        const q = s.players.find(
          (x) =>
            x.id ===
            s.order[(ix + direction * d + s.order.length) % s.order.length],
        );
        if (q && registersAlive(q)) return q;
      }
      return p;
    };
    return [find(-1), find(1)];
  };
  const eligibleEvil = (p: P) => alignmentOf(p) === "Evil";
  const apparentRole = (p: P, s: S) =>
    scriptApparentRole?.(s, p) ??
    (p.realRole === "drunk" ? p.role : p.realRole);
  const registersAs = (p: P, team: Team, r: () => number) =>
    (p.abilityRole ?? p.realRole) === "recluse" && abilityWorks(p)
      ? team === "Minion" || team === "Demon"
        ? r() < 0.5
        : team === "Outsider"
          ? r() >= 0.5
          : false
      : (p.abilityRole ?? p.realRole) === "spy" && abilityWorks(p)
        ? team === "Minion"
          ? r() >= 0.75
          : (team === "Townsfolk" || team === "Outsider") && r() < 0.75
        : p.team === team;
  const registersEvil = (p: P, r: () => number, decision?: boolean) =>
    (p.abilityRole ?? p.realRole) === "recluse" && abilityWorks(p)
      ? (decision ?? r() < 0.5)
      : (p.abilityRole ?? p.realRole) === "spy" && abilityWorks(p)
        ? (decision ?? r() >= 0.75)
        : eligibleEvil(p);
  function evilRegistrationChoices(
    s: S,
    focal: P,
    kind: "chef" | "empath",
    desiredCount: number,
    spyRegistersGood?: boolean,
  ) {
    const ambiguous = s.players.filter(
      (player) =>
        abilityWorks(player) &&
        ((player.abilityRole ?? player.realRole) === "recluse" ||
          (player.abilityRole ?? player.realRole) === "spy"),
    );
    const ring = s.order.map((id) =>
      s.players.find((player) => player.id === id)!,
    );
    const [left, right] = neighbors(s, focal);
    for (let mask = 0; mask < 2 ** ambiguous.length; mask++) {
      const choices = new Map(
        ambiguous.map((player, index) => [
          player.id,
          Boolean(mask & (1 << index)),
        ]),
      );
      const spy = ambiguous.find(
        (player) => (player.abilityRole ?? player.realRole) === "spy",
      );
      if (
        spy &&
        spyRegistersGood !== undefined &&
        choices.get(spy.id) !== !spyRegistersGood
      )
        continue;
      const isEvil = (player: P) =>
        choices.get(player.id) ?? eligibleEvil(player);
      const count =
        kind === "empath"
          ? [left, right].filter(isEvil).length
          : ring.reduce(
              (total, player, index) =>
                total +
                Number(
                  isEvil(player) && isEvil(ring[(index + 1) % ring.length]),
                ),
              0,
            );
      if (count === desiredCount) return Object.fromEntries(choices);
    }
    return undefined;
  }
  function removeLastInfo(info: string[], matches: (value: string) => boolean) {
    for (let i = info.length - 1; i >= 0; i--)
      if (matches(info[i])) {
        info.splice(i, 1);
        return;
      }
  }
  const makeInfo = (
    s: S,
    p: P,
    kind: string,
    r: () => number,
    storytellerDecision?: StorytellerDecisionOverrides["playerInformation"] extends
      Record<string, infer T> | undefined
      ? T
      : never,
  ) => {
    const ring = s.order.map((id) => s.players.find((x) => x.id === id)!);
    const evilOverrides =
      kind === "chef" &&
      abilityWorks(p) &&
      storytellerDecision?.count !== undefined
        ? evilRegistrationChoices(
            s,
            p,
            "chef",
            storytellerDecision.count,
            storytellerDecision.spyRegistersGood,
          )
        : undefined;
    const spyRegistersEvil =
      storytellerDecision?.spyRegistersGood === undefined
        ? undefined
        : !storytellerDecision.spyRegistersGood;
    const evil = (x: P) =>
      registersEvil(
        x,
        r,
        (x.abilityRole ?? x.realRole) === "spy"
          ? spyRegistersEvil
          : evilOverrides?.[x.id],
      );
    if (!abilityWorks(p)) {
      if (kind === "chef") {
        const maxCount = maxAdjacentEvilPairs(
          s.players.filter(eligibleEvil).length,
          s.players.length,
        );
        const n =
          storytellerDecision?.count !== undefined &&
          storytellerDecision.count >= 0 &&
          storytellerDecision.count <= maxCount
            ? storytellerDecision.count
            : Math.floor(r() * (maxCount + 1));
        return `You sense ${n} neighboring evil pair${n === 1 ? "" : "s"}.`;
      }
      const selectedTarget = s.players.find(
        (player) =>
          player.id === storytellerDecision?.firstTargetPlayerId &&
          player.id !== p.id,
      );
      const selectedOther = s.players.find(
        (player) =>
          player.id === storytellerDecision?.secondTargetPlayerId &&
          player.id !== p.id &&
          player.id !== selectedTarget?.id,
      );
      const team: Team =
        kind === "washerwoman"
          ? "Townsfolk"
          : kind === "librarian"
            ? "Outsider"
            : "Minion";
      const selectedRole = storytellerDecision?.roleId
        ? roleMap[storytellerDecision.roleId]
        : undefined;
      if (selectedTarget && selectedOther && selectedRole?.team === team) {
        return `One of ${selectedTarget.name} or ${selectedOther.name} is the ${selectedRole.name}.`;
      }
      const candidates = s.players.filter((x) => x.id !== p.id);
      const target = pick(candidates, r),
        other = pick(
          candidates.filter((x) => x.id !== target.id),
          r,
        );
      const shown = pick(byTeam(team), r);
      return `One of ${target.name} or ${other.name} is the ${roleMap[shown].name}.`;
    }
    if (
      abilityWorks(p) &&
      ["washerwoman", "librarian", "investigator"].includes(kind)
    ) {
      const targetTeam: Team =
        kind === "washerwoman"
          ? "Townsfolk"
          : kind === "librarian"
            ? "Outsider"
            : "Minion";
      const first = s.players.find(
        (player) =>
          player.id === storytellerDecision?.firstTargetPlayerId &&
          player.id !== p.id,
      );
      const second = s.players.find(
        (player) =>
          player.id === storytellerDecision?.secondTargetPlayerId &&
          player.id !== p.id &&
          player.id !== first?.id,
      );
      const shownRole = storytellerDecision?.roleId
        ? roleMap[storytellerDecision.roleId]
        : undefined;
      const canRegister =
        first &&
        (first.abilityRole ?? first.realRole) === "recluse" &&
        abilityWorks(first)
          ? targetTeam === "Outsider" || targetTeam === "Minion"
          : first &&
              (first.abilityRole ?? first.realRole) === "spy" &&
              abilityWorks(first)
            ? true
            : first?.team === targetTeam;
      const legalShownRole =
        first &&
        ((first.abilityRole ?? first.realRole) === "recluse" ||
          (first.abilityRole ?? first.realRole) === "spy") &&
        abilityWorks(first)
          ? shownRole?.team === targetTeam
          : shownRole?.id === (first?.abilityRole ?? first?.realRole);
      if (
        first &&
        second?.alive &&
        shownRole &&
        canRegister &&
        legalShownRole
      ) {
        return `One of ${first.name} or ${second.name} is the ${shownRole.name}.`;
      }
    }
    if (
      kind === "washerwoman" ||
      kind === "librarian" ||
      kind === "investigator"
    ) {
      const targetTeam: Team =
        kind === "washerwoman"
          ? "Townsfolk"
          : kind === "librarian"
            ? "Outsider"
            : "Minion";
      const possibleTargets = s.players.filter((x) => x.id !== p.id);
      const target = possibleTargets.find((x) => registersAs(x, targetTeam, r));
      if (!target)
        return `${kind === "librarian" ? "No Outsiders are in play." : "No information is available."}`;
      const decoys = possibleTargets.filter(
        (x) => x.id !== target.id && x.alive,
      );
      const other = decoys.length ? pick(decoys, r) : target;
      let shown = target.abilityRole ?? target.realRole;
      if (
        (target.abilityRole ?? target.realRole) === "recluse" &&
        abilityWorks(target)
      )
        shown = pick(byTeam(targetTeam), r);
      if (
        (target.abilityRole ?? target.realRole) === "spy" &&
        abilityWorks(target)
      )
        shown = pick(byTeam(targetTeam), r);
      return `One of ${target.name} or ${other.name} is the ${roleMap[shown].name}.`;
    }
    if (kind === "chef") {
      let n = 0;
      for (let i = 0; i < ring.length; i++)
        if (evil(ring[i]) && evil(ring[(i + 1) % ring.length])) n++;
      return `You sense ${n} neighboring evil pair${n === 1 ? "" : "s"}.`;
    }
    return "";
  };
  function queueNight(
    s: S,
    r: () => number,
    storytellerDecisions?: StorytellerDecisionOverrides,
  ) {
    const tasks: Task[] = [];
    s.players.forEach((p) => {
      p.poisoned = false;
      delete p.goonTriggeredTonight;
      delete p.poisonedBy;
      if (p.drunkThroughDay !== undefined && p.drunkThroughDay <= s.day)
        delete p.drunkThroughDay;
    });
    for (const demon of s.players.filter(({ team }) => team === "Demon"))
      demon.info = demon.info.filter(
        (line) => !line.startsWith("The Lunatic chose "),
      );
    for (const id of s.vigormortisPoisonTargets ?? []) {
      const target = s.players.find((player) => player.id === id);
      if (target) target.poisoned = true;
    }
    if (s.cannibalPoisoned) {
      const cannibal = s.players.find(
        (player) => player.realRole === "cannibal",
      );
      if (cannibal) cannibal.poisoned = true;
    }
    refreshPukkaPoison(s);
    s.nightDeaths = [];
    s.nightRevivalIds = [];
    s.nightPublicAliveIds = alive(s).map(({ id }) => id);
    s.wokeTonight = [];
    if (s.firstNight && s.players.length >= 7) {
      const lunatic = s.players.find(({ realRole }) => realRole === "lunatic");
      if (lunatic && lunatic.role !== "pukka") s.wokeTonight.push(lunatic.id);
    }
    s.blockedNightWakeIds = [];
    const push = (id: string, k: string) => {
      const p = s.players.find((x) => x.id === id);
      if (
        p &&
        (p.alive ||
          roleHooks.get(k)?.actsWhileDead ||
          (p.team === "Minion" && s.vigormortisVictims?.includes(p.id)))
      )
        tasks.push({ playerId: id, kind: k });
    };
    const pushRole = (id: string) =>
      s.players.forEach((p) => {
        if (
          apparentRole(p, s) === id ||
          roleHooks.get(p.realRole)?.actsAs?.({ s, p }, id)
        )
          push(p.id, id);
      });
    if (s.firstNight && s.players.length >= 7) {
      const allMinions = s.players.filter((x) => x.team === "Minion");
      const minions = allMinions.filter(
        (x) => !hiddenMinionRoles.includes(x.realRole),
      );
      const demon = s.players.find((x) => x.team === "Demon");
      for (const p of minions) {
        const otherMinions = minions
          .filter((x) => x.id !== p.id)
          .map((x) => x.name);
        p.info.push(
          `The Demon is ${demon?.name ?? "unknown"}. ${otherMinions.length ? `Your fellow Minion${otherMinions.length === 1 ? "" : "s"}: ${otherMinions.join(", ")}.` : "You are the only Minion."}`,
        );
      }
      for (const p of s.players)
        if (p.team === "Demon")
          p.info.push(
            `Your Minions: ${allMinions.map((x) => x.name).join(", ")}. Possible bluffs: ${s.demonBluffs.map((x) => roleMap[x].name).join(", ")}.`,
          );
    }
    if (s.firstNight) {
      for (const p of s.players) {
        roleHooks.get(p.realRole)?.onGameStart?.({
          s,
          p,
          random: r,
          storytellerDecisions,
          services: roleServices,
        });
      }
    }
    const order = [...(s.firstNight ? nightOrder.first : nightOrder.other)];
    if (s.firstNight)
      for (const { id } of roles.filter((role) => role.wakesOnFirstNight)) {
        if (order.includes(id)) continue;
        const laterPosition = nightOrder.other.indexOf(id);
        const nextRole = order.findIndex(
          (entry) =>
            laterPosition >= 0 &&
            nightOrder.other.indexOf(entry) > laterPosition &&
            nightOrder.other.includes(entry),
        );
        order.splice(nextRole < 0 ? order.length : nextRole, 0, id);
      }
    for (const entry of order) {
      if (entry === "new-imp-info") {
        for (const id of s.newDemonIds ?? [])
          if (
            s.players.some(
              (p) => p.id === id && p.alive && p.realRole === "imp",
            )
          )
            tasks.push({ playerId: id, kind: entry });
      } else if (entry !== "undertaker" || s.priorExecution) {
        pushRole(entry);
      }
    }
    s.queue = tasks;
    s.current = null;
    advanceNight(s, r, storytellerDecisions);
  }
  function checkWin(s: S) {
    if (s.winner) return true;
    if (s.mastermindFinalDay !== undefined) return false;
    const imp = s.players.find((p) => p.team === "Demon" && p.alive);
    if (!imp) {
      s.winner = "Good";
      s.endReason ??= "The Demon is dead.";
      s.phase = "finished";
      return true;
    }
    if (s.players.filter((p) => p.alive).length <= 2) {
      s.winner = "Evil";
      s.endReason = "Only two players remain alive.";
      s.phase = "finished";
      return true;
    }
    return false;
  }
  function protectedFromDemon(s: S, target: P) {
    return s.players.some(
      (player) =>
        roleHooks
          .get(apparentRole(player, s))
          ?.protectsFromDemon?.(s, player, target) ||
        roleHooks.get(player.realRole)?.protectsFromDemon?.(s, player, target),
    );
  }
  function isProtectedFromDeath(
    s: S,
    target: P,
    cause: DeathCause,
    r: () => number,
    storytellerDecisions?: StorytellerDecisionOverrides,
  ) {
    return (
      cause !== "assassin" &&
      ((cause === "demon" && protectedFromDemon(s, target)) ||
        s.players.some((player) =>
          roleHooks.get(player.realRole)?.protectsFromDeath?.({
            s,
            p: player,
            target,
            cause,
            random: r,
            storytellerDecisions,
            services: roleServices,
          }),
        ))
    );
  }
  function kill(
    s: S,
    p: P,
    by: DeathCause,
    r: () => number,
    storytellerDecisions?: StorytellerDecisionOverrides,
  ) {
    if (!p.alive) return;
    const aliveBefore = alive(s).length;
    if (isProtectedFromDeath(s, p, by, r, storytellerDecisions)) return;
    if (by === "demon" && hasMayorAbility(s, p) && abilityWorks(p)) {
      const others = s.players.filter((x) => x.id !== p.id);
      p =
        others.find(
          (candidate) =>
            candidate.id === storytellerDecisions?.mayorRedirectTargetId,
        ) ?? pick(others, r);
      if (isProtectedFromDeath(s, p, by, r, storytellerDecisions)) return;
    }
    const wasRegisteredAlive = registersAlive(p);
    if (
      by !== "assassin" &&
      roleHooks.get(p.realRole)?.survivesDeath?.({
        s,
        p,
        cause: by,
        services: roleServices,
      })
    ) {
      if (wasRegisteredAlive && !registersAlive(p)) {
        if (s.phase === "day") s.dayDeathOccurred = true;
        if (by === "execution") s.priorExecution = p.id;
        if (s.phase === "night") s.nightDeaths.push(p.name);
      }
      return;
    }
    p.alive = false;
    roleHooks.get(p.realRole)?.onDeath?.({
      s,
      p,
      cause: by,
      random: r,
      storytellerDecisions,
      services: roleServices,
    });
    if (s.phase === "day" && wasRegisteredAlive) {
      s.dayDeathOccurred = true;
      if (p.team === "Outsider") s.outsiderDiedToday = true;
    }
    const retainsVigormortisAbility =
      by === "demon" &&
      p.team === "Minion" &&
      s.players.some(
        (player) =>
          player.alive &&
          player.realRole === "vigormortis" &&
          abilityWorks(player),
      );
    if (
      (p.abilityRole ?? p.realRole) === "poisoner" &&
      !retainsVigormortisAbility &&
      !s.vigormortisVictims?.includes(p.id)
    ) {
      for (const target of s.players)
        if (target.poisonedBy === p.id) {
          target.poisoned = false;
          delete target.poisonedBy;
        }
    }
    if (by === "execution") s.priorExecution = p.id;
    if (s.phase === "night") {
      if (wasRegisteredAlive) s.nightDeaths.push(p.name);
      if (apparentRole(p, s) === "ravenkeeper")
        s.queue.unshift({ playerId: p.id, kind: "ravenkeeper" });
    }
    if (
      apparentRole(p, s) === "saint" &&
      by === "execution" &&
      abilityWorks(p)
    ) {
      s.winner = "Evil";
      s.endReason = "The Saint was executed.";
      s.phase = "finished";
    }
    if (p.realRole === "imp" && by !== "demon") {
      const sw = s.players.find(
        (x) => x.realRole === "scarlet-woman" && x.alive && abilityWorks(x),
      );
      if (sw && aliveBefore >= 5) {
        sw.realRole = "imp";
        sw.role = "imp";
        sw.team = "Demon";
        s.newDemonIds ??= [];
        s.newDemonIds.push(sw.id);
      } else {
        s.endReason = "The Demon died without a successor.";
      }
    }
    for (const player of s.players) {
      if (!player.alive) continue;
      roleHooks.get(player.realRole)?.afterDeath?.({
        s,
        p: player,
        target: p,
        cause: by,
        random: r,
        storytellerDecisions,
        services: roleServices,
      });
    }
    if (s.phase !== "night" && by !== "demon") checkWin(s);
  }
  function revive(
    s: S,
    player: P,
    afterRole: string,
    random: () => number,
    storytellerDecisions?: StorytellerDecisionOverrides,
  ) {
    if (player.alive) return;
    player.alive = true;
    delete player.registersDead;
    delete player.moonchildPending;
    player.onceUsed = false;
    player.ghostVote = true;
    (s.nightRevivalIds ??= []).push(player.id);

    const kind = apparentRole(player, s);
    const task = { playerId: player.id, kind };
    if (
      s.queue.some(
        (queued) => queued.playerId === player.id && queued.kind === kind,
      )
    )
      return;
    const openingAbility =
      roleMap[kind].first && roleHooks.get(kind)?.automaticNight;
    if (openingAbility) {
      (s.wokeTonight ??= []).push(player.id);
      openingAbility({
        s,
        p: player,
        random,
        storytellerDecisions,
        services: roleServices,
      });
      return;
    }
    const order = s.firstNight ? nightOrder.first : nightOrder.other;
    const position = order.indexOf(kind);
    if (position < 0 || position <= order.indexOf(afterRole)) return;
    const next = s.queue.findIndex(
      (queued) => order.indexOf(queued.kind) > position,
    );
    s.queue.splice(next < 0 ? s.queue.length : next, 0, task);
  }

  function chooseNightTarget(s: S, actor: P, target: P) {
    roleHooks
      .get(target.realRole)
      ?.onChosenAtNight?.({ s, p: target, actor, services: roleServices });
    refreshPukkaPoison(s);
  }

  const roleServices: RoleServices = {
    roles,
    roleMap,
    byTeam,
    pick,
    alive,
    neighbors,
    abilityWorks,
    effectiveRole: (player) => player.abilityRole ?? player.realRole,
    registersEvil,
    evilRegistrationChoices,
    makeInfo,
    chooseNightTarget,
    protectedFromDemon,
    isProtectedFromDeath,
    revive,
    kill,
  };

  function nightChoice(s: S, p: P, kind: string) {
    const hooks = roleHooks.get(kind);
    return hooks?.nightChoiceFor
      ? hooks.nightChoiceFor({ s, p })
      : hooks?.nightChoice;
  }

  function nightTargets(s: S, p: P, choice: NightChoice) {
    return s.players.filter(
      (target) =>
        (choice.allowSelf || target.id !== p.id) &&
        (choice.canTarget?.({ s, p, target }) ?? true),
    );
  }

  function advanceNight(
    s: S,
    r: () => number,
    storytellerDecisions?: StorytellerDecisionOverrides,
  ) {
    if (s.phase === "finished") return;
    while (s.queue.length) {
      const task = s.queue.shift()!;
      const p = s.players.find((x) => x.id === task.playerId);
      if (
        !p ||
        (!p.alive &&
          task.kind !== "ravenkeeper" &&
          !roleHooks.get(task.kind)?.actsWhileDead &&
          !(p.team === "Minion" && s.vigormortisVictims?.includes(p.id)))
      )
        continue;
      if (task.kind === "new-imp-info") {
        p.info.push("You are now the Imp.");
        s.newDemonIds = (s.newDemonIds ?? []).filter((id) => id !== p.id);
        continue;
      }
      const hooks = roleHooks.get(task.kind);
      if (hooks?.shouldWake?.({ s, p }) === false) continue;
      hooks?.beforeNightChoice?.({
        s,
        p,
        random: r,
        storytellerDecisions,
        services: roleServices,
      });
      if (
        s.blockedNightWakeIds?.includes(p.id) &&
        p.team === "Demon" &&
        task.kind === p.realRole
      ) {
        hooks?.onNightWakeBlocked?.({
          s,
          p,
          random: r,
          storytellerDecisions,
          services: roleServices,
        });
        refreshPukkaPoison(s);
        continue;
      }
      const resolve =
        hooks?.automaticNight ??
        (s.firstNight ? hooks?.openingNight : undefined);
      if (resolve) {
        (s.wokeTonight ??= []).push(p.id);
        resolve({
          s,
          p,
          random: r,
          storytellerDecisions,
          services: roleServices,
        });
        refreshPukkaPoison(s);
        continue;
      }
      const choice = nightChoice(s, p, task.kind);
      if (
        !choice ||
        ((!choice.passLabel || choice.canPass?.({ s, p }) === false) &&
          !choice.characterOnly &&
          nightTargets(s, p, choice).length < (choice.targetCount ?? 1))
      )
        continue;
      (s.wokeTonight ??= []).push(p.id);
      s.current = task;
      return;
    }
    s.current = null;
    finishNight(s);
  }
  function finishNight(s: S) {
    if (s.phase === "finished") return;
    s.notices = s.duskRoleNotices ?? [];
    delete s.duskRoleNotices;
    if (s.nightDeaths.length)
      s.notices.push(`${s.nightDeaths.join(" and ")} died during the night.`);
    else s.notices.push("No one died during the night.");
    const revived = s.players.filter(
      (p) => p.alive && s.nightRevivalIds?.includes(p.id),
    );
    for (const player of revived)
      s.notices.push(`${player.name} returned to life overnight.`);
    if (!checkWin(s)) {
      s.phase = "day";
      s.day = Math.max(1, s.day + 1);
      s.dayStage = "discussion";
      s.discussionEndsAt = Date.now() + 5 * 60 * 1000;
      s.executedToday = false;
      s.outsiderDiedToday = false;
      s.dayDeathOccurred = false;
      s.botNominationsDecided = [];
      s.notices.push("The town gathers. Discussion begins.");
    }
    s.firstNight = false;
    s.priorExecution = null;
    s.current = null;
    s.attackResolved = false;
  }
  function resolveFinalDay(s: S, executed?: P) {
    if (s.mastermindFinalDay !== s.day) return;
    const executedGood = executed && alignmentOf(executed) === "Good";
    s.winner = executedGood ? "Evil" : "Good";
    s.endReason = executedGood
      ? "A good player was executed on the Mastermind's final day."
      : "No good player was executed on the Mastermind's final day.";
    s.phase = "finished";
  }

  function startNight(
    s: S,
    r: () => number,
    storytellerDecisions?: StorytellerDecisionOverrides,
  ) {
    if (s.phase === "finished") return;
    resolveFinalDay(s);
    if (s.winner) return;
    const targets = alive(s);
    for (const p of s.players) {
      const choice = roleHooks.get(p.realRole)?.dayChoice;
      if (!choice?.pending({ s, p })) continue;
      if (
        !p.isBot &&
        targets.length &&
        Date.now() < (s.duskChoiceDeadline ?? Infinity)
      ) {
        s.duskChoiceDeadline ??= Date.now() + 60_000;
        return;
      }
      choice.resolve({
        s,
        p,
        random: r,
        storytellerDecisions,
        services: roleServices,
        target: p.isBot && targets.length ? pick(targets, r) : undefined,
      });
    }
    delete s.duskChoiceDeadline;
    for (const p of s.players) {
      if (!p.alive) continue;
      roleHooks.get(p.realRole)?.beforeDusk?.({
        s,
        p,
        random: r,
        storytellerDecisions,
        services: roleServices,
      });
      if (s.winner) return;
    }
    if (
      !s.executedToday &&
      alive(s).length === 3 &&
      s.players.some((p) => hasMayorAbility(s, p) && p.alive && abilityWorks(p))
    ) {
      s.winner = "Good";
      s.endReason =
        "No one was executed with three players alive, so the Mayor wins for Good.";
      s.phase = "finished";
      s.notices.push("The Mayor's ability ends the game. Good wins.");
      return;
    }
    s.phase = "night";
    s.dayStage = null;
    s.nominationStage = null;
    s.nominationEndsAt = null;
    s.discussionEndsAt = null;
    s.nominations = [];
    s.nominationResults = [];
    s.executionBlock = null;
    s.executionBlockVotes = 0;
    s.executionBlockTied = false;
    s.nominatedBy = [];
    s.botNominationsDecided = [];
    s.botVotesDecided = [];
    s.votes = {};
    s.voteChoices = {};
    s.voteOrder = [];
    s.voteCursor = 0;
    s.currentVoterId = null;
    s.currentNominee = null;
    s.voteTurnEndsAt = null;
    s.previousNightPicks = s.nightPicks;
    s.nightPicks = {};
    s.attackResolved = false;
    queueNight(s, r, storytellerDecisions);
  }
  function projectCannibalInfo(value: string) {
    const prefix = (night?: string) =>
      `Your information${night ? ` (Night ${night})` : ""}: `;
    const grandmother = value.match(/^Your grandchild is (.+), the (.+)\.$/);
    if (grandmother) return `${prefix()}${grandmother[1]}, ${grandmother[2]}.`;

    const playerPair = value.match(/^One of (.+?) or (.+?) is the (.+)\.$/);
    if (playerPair)
      return `${prefix()}${playerPair[1]}, ${playerPair[2]}, ${playerPair[3]}.`;

    const chef = value.match(/^You sense (\d+) neighboring evil pairs?\.$/);
    if (chef) return `${prefix()}${chef[1]}.`;
    if (value === "No Outsiders are in play.") return `${prefix()}0.`;
    if (value === "No information is available.") return `${prefix()}0.`;
    const godfather = value.match(/^Outsiders in play: (.+)\.$/);
    if (godfather) return `${prefix()}${godfather[1]}.`;

    const match = value.match(/^(.+?)(?: \(Night (\d+)\))?: (.*)$/);
    const role = match && roles.find(({ name }) => name === match[1]);
    if (!match || !role) return value;
    const [, , night, result] = match;
    const label = prefix(night);
    if (role.id === "oracle") {
      const count = result.match(/^(\d+) dead players? (?:is|are) evil\.$/);
      if (count) return `${label}${count[1]}.`;
    }
    if (["empath", "chambermaid"].includes(role.id) && /^\d+\.$/.test(result))
      return `${label}${result}`;
    if (role.id === "fortune-teller" && /^(yes|no)\.$/.test(result))
      return `${label}${result}`;
    if (role.id === "seamstress") {
      const alignment = result.match(/^(same|different) alignment\.$/);
      if (alignment)
        return `${label}${alignment[1] === "same" ? "yes" : "no"}.`;
    }
    if (role.id === "noble") {
      const count = result.match(/^exactly one of (.+) is evil\.$/);
      if (count) return `${label}${count[1]}, 1.`;
    }
    if (role.id === "undertaker") {
      const character = result.match(/^the executed player was (.+)\.$/);
      if (character) return `${label}${character[1].replace(/^the /i, "")}.`;
    }
    if (role.id === "ravenkeeper") {
      const reveal = result.match(/^(.+) is (.+)\.$/);
      if (reveal)
        return `${label}${reveal[1]}, ${reveal[2].replace(/^the /i, "")}.`;
    }
    return `${label}${result}`;
  }

  function project(s: S, id: string): PlayerPrivateView | null {
    const p = s.players.find((x) => x.id === id);
    if (!p) return null;
    if (
      s.currentNominee &&
      (s.nominationStage === "accusation" ||
        s.nominationStage === "defense" ||
        s.nominationStage === "countdown")
    )
      s.nominationStage = "accusation-defense";
    const role = roleMap[p.role];
    const isCannibal = p.realRole === "cannibal";
    const currentVoterId = nextVotePlayerId(s);
    const voteSeatIndex = voteOrder(s).indexOf(id);
    const voteCursor =
      s.voteCursor ??
      (currentVoterId
        ? voteOrder(s).indexOf(currentVoterId)
        : voteOrder(s).length);
    const canStillVote = voteSeatIndex >= voteCursor;
    const voteChoice = voteChoices(s)[id];
    const info = [...p.info];
    if (!p.alive && s.phase === "night") {
      const executed = s.players.find((x) => x.id === s.priorExecution);
      if (p.realRole === "undertaker" && executed) {
        const prefix = `Undertaker: the executed player was ${roleMap[executed.realRole].name}.`;
        removeLastInfo(
          info,
          (value) =>
            value === prefix ||
            value.startsWith(`Undertaker (Night ${s.day + 1}):`),
        );
      }
      if (p.realRole === "empath")
        removeLastInfo(
          info,
          (value) =>
            /^Empath: \d+\.$/.test(value) ||
            value.startsWith(`Empath (Night ${s.day + 1}):`),
        );
      if (p.realRole === "fortune-teller")
        removeLastInfo(info, (value) =>
          value.startsWith(`Fortune Teller (Night ${s.day + 1}):`),
        );
    }
    if (!p.alive && s.phase === "day") {
      const notices = s.notices ?? [];
      const latestDawn = notices.reduce(
        (found, value, index) =>
          value.includes("died during the night.") ? index : found,
        -1,
      );
      const latestDayStart = notices.reduce(
        (found, value, index) =>
          value.includes("Discussion begins.") ? index : found,
        -1,
      );
      const diedThisNight =
        (s.nightDeaths ?? []).includes(p.name) ||
        (latestDawn > latestDayStart && notices[latestDawn].includes(p.name));
      if (diedThisNight) {
        let executedPlayer: P | undefined;
        for (let i = latestDayStart + 1; i < latestDawn; i++)
          executedPlayer =
            s.players.find((candidate) =>
              notices[i].includes(`${candidate.name} is executed.`),
            ) ?? executedPlayer;
        if (p.realRole === "undertaker" && executedPlayer)
          removeLastInfo(
            info,
            (value) =>
              value ===
                `Undertaker: the executed player was ${roleMap[executedPlayer!.realRole].name}.` ||
              value.startsWith(`Undertaker (Night ${s.day}):`),
          );
        if (p.realRole === "empath")
          removeLastInfo(
            info,
            (value) =>
              /^Empath: \d+\.$/.test(value) ||
              value.startsWith(`Empath (Night ${s.day}):`),
          );
        if (p.realRole === "fortune-teller")
          removeLastInfo(info, (value) =>
            value.startsWith(`Fortune Teller (Night ${s.day}):`),
          );
      }
    }
    const actions: PlayerPrivateView["actions"] = [];
    let prompt: string | null = null;
    const add = (label: string, command: GameCommand, characterName?: string) =>
      actions.push({
        id: `${String(command.type)}-${JSON.stringify(command)}`,
        label,
        command,
        ...(characterName ? { characterName } : {}),
      });
    if (s.phase === "night" && s.current?.playerId === id) {
      const k = s.current.kind;
      prompt = isCannibal
        ? "Make your choice or pass. You are not told which character's ability this is."
        : `Night action: ${(k === "lunatic" ? p.role : k).replaceAll("-", " ")}.`;
      const choice = nightChoice(s, p, k);
      if (choice) {
        if (choice.passLabel && choice.canPass?.({ s, p }) !== false)
          add(isCannibal ? "Skip this choice" : choice.passLabel, {
            type: "NIGHT_CHOOSE",
            pass: true,
          });
        const targets = choice.characterOnly ? [] : nightTargets(s, p, choice);
        if (choice.characterOnly) {
          for (const role of roles)
            add(
              isCannibal ? "Choose a character" : `${choice.label}${role.name}`,
              { type: "NIGHT_CHOOSE", characterId: role.id },
              isCannibal ? undefined : role.name,
            );
        }
        for (const target of targets) {
          if (choice.characterChoice) {
            for (const role of roles)
              add(
                isCannibal
                  ? `Choose ${target.name}`
                  : `${choice.label}${target.name} as ${role.name}`,
                {
                  type: "NIGHT_CHOOSE",
                  targetPlayerId: target.id,
                  characterId: role.id,
                },
                isCannibal ? undefined : role.name,
              );
          } else if (choice.targetCount === 2) {
            for (const second of targets) {
              if (second.id === target.id) continue;
              add(
                `${isCannibal ? "Choose " : choice.label}${target.name} + ${second.name}`,
                {
                  type: "NIGHT_CHOOSE",
                  targetPlayerId: target.id,
                  secondTargetPlayerId: second.id,
                },
              );
            }
          } else {
            add(`${isCannibal ? "Choose " : choice.label}${target.name}`, {
              type: "NIGHT_CHOOSE",
              targetPlayerId: target.id,
            });
          }
        }
      }
    }
    if (s.phase === "day") {
      const choice = roleHooks.get(p.realRole)?.dayChoice;
      if (choice?.pending({ s, p })) {
        for (const target of alive(s))
          add(`${choice.label}${target.name}`, {
            type: "DAY_ROLE_CHOOSE",
            targetPlayerId: target.id,
          });
      }
    }
    if (s.phase === "day" && registersAlive(p)) {
      for (const role of roles) {
        const claim = roleHooks.get(role.id)?.publicClaim;
        if (
          !claim ||
          p.publicClaimDays?.[role.id] === s.day ||
          s.duskChoiceDeadline !== undefined
        )
          continue;
        if (role.id === "gossip") {
          add("Claim Gossip", {
            type: "DAY_ROLE_CLAIM",
            roleId: "gossip",
            statementText: "",
          });
          continue;
        }
        for (const target of s.players) {
          for (const statement of claim.options(roles)) {
            add(
              `Claim ${role.name}: ${target.name} is ${statement.label}`,
              {
                type: "DAY_ROLE_CLAIM",
                roleId: role.id,
                targetPlayerId: target.id,
                characterId: statement.id,
              },
              statement.label,
            );
          }
        }
      }
      const hasSlayerAbility =
        p.role === "slayer" || p.abilityRole === "slayer";
      if (hasSlayerAbility && !p.onceUsed) {
        for (const t of s.players)
          add(`${isCannibal ? "Choose" : "Slay"} ${t.name}`, {
            type: "SLAYER_SHOT",
            targetPlayerId: t.id,
          });
      } else if (roleMap.slayer && !hasSlayerAbility) {
        for (const t of s.players)
          add(`Pretend to slay ${t.name}`, {
            type: "SLAYER_SHOT",
            targetPlayerId: t.id,
          });
      }
      if (
        !s.currentNominee &&
        !s.executedToday &&
        (s.dayStage ?? "nominations") === "nominations"
      )
        for (const t of s.players.filter((x) => !s.nominations.includes(x.id)))
          add(`Nominate ${t.name}${registersAlive(t) ? "" : " (dead)"}`, {
            type: "NOMINATE",
            nomineeId: t.id,
          });
    }
    if (
      s.phase === "day" &&
      s.currentNominee &&
      (s.nominationStage === "voting" ||
        s.nominationStage === "vote-countdown") &&
      canStillVote &&
      (registersAlive(p) || p.ghostVote)
    ) {
      const masterId = s.nightPicks[p.id]?.[0];
      const canVoteYes =
        p.realRole !== "butler" ||
        !registersAlive(p) ||
        !abilityWorks(p) ||
        (masterId !== undefined && s.votes[masterId] === true);
      if (voteChoice === "yes")
        add("Lower hand", {
          type: "VOTE",
          vote: false,
          nomineeId: s.currentNominee,
        });
      else if (canVoteYes)
        add(registersAlive(p) ? "Raise hand to vote yes" : "Use ghost vote", {
          type: "VOTE",
          vote: true,
          nomineeId: s.currentNominee,
        });
      if (p.isBot)
        add("Keep hand down (no)", {
          type: "VOTE",
          vote: false,
          nomineeId: s.currentNominee,
        });
    }
    if (s.phase === "day" && p.isHost) {
      if (!s.currentNominee && s.dayStage === "discussion")
        add("Start nominations early", { type: "OPEN_NOMINATIONS" });
      else if (s.currentNominee && s.nominationStage === "accusation-defense")
        add("Start the vote", {
          type: "ADVANCE_NOMINATION",
          nomineeId: s.currentNominee,
          stage: s.nominationStage,
        });
      else if (!s.currentNominee && s.dayStage === "nominations")
        add("Close nominations and begin night", { type: "CLOSE_NOMINATIONS" });
    }
    if (
      s.phase === "day" &&
      s.currentNominee &&
      s.nominationStage === "vote-countdown"
    ) {
      prompt =
        "Voting starts in five seconds. Raise your hand now if you plan to vote yes; you can lower it until your seat is passed.";
    } else if (
      s.phase === "day" &&
      s.currentNominee &&
      (s.nominationStage ?? "voting") !== "voting"
    ) {
      prompt =
        s.nominationEndsAt !== null && Date.now() >= s.nominationEndsAt
          ? "Accusation and defence time is up. The timer is only a suggestion; wait for the host to start the vote."
          : "The nominator makes their accusation and the nominee may respond. The timer is a suggestion; the host starts the vote when everyone is ready.";
    }
    if (
      s.phase === "day" &&
      s.currentNominee &&
      (s.nominationStage ?? "voting") === "voting"
    ) {
      const currentVoter = s.players.find((x) => x.id === currentVoterId);
      if (!registersAlive(p) && !p.ghostVote)
        prompt = "You have no ghost vote remaining, so your seat is skipped.";
      else if (voteSeatIndex < voteCursor)
        prompt = `Your seat has been passed. Your vote is final.`;
      else if (voteChoice === "yes")
        prompt =
          currentVoterId === id
            ? "Your hand is raised. The Storyteller is counting your seat now."
            : "Your hand is raised. You can lower it until the Storyteller passes your seat.";
      else if (currentVoterId === id)
        prompt =
          p.realRole === "butler" &&
          abilityWorks(p) &&
          s.nightPicks[p.id]?.[0] &&
          s.votes[s.nightPicks[p.id]![0]] !== true
            ? "Your seat is being counted. Keep your hand down for no; raise it only if your Master has their hand raised or has already voted yes."
            : "Your seat is being counted. Raise your hand to vote yes; if it stays down when the Storyteller passes, it counts as no.";
      else
        prompt = `You may raise your hand early or wait. You can lower it until your seat is passed. No button is needed for a no vote. Voting proceeds clockwise, ending with the nominee; ${currentVoter?.name ?? "the next player"} is being counted now.`;
    } else if (s.phase === "day" && registersAlive(p)) {
      prompt =
        s.dayStage === "discussion"
          ? "Discussion time is open. Nominations begin when the timer ends, or the host can open them early."
          : s.executedToday
            ? "An execution has ended the day. Night is beginning."
            : s.nominatedBy.includes(id)
              ? "You have used your nomination for today. Wait for another player to nominate."
              : s.executionBlock
                ? `${s.players.find((x) => x.id === s.executionBlock)?.name} is on the block with ${s.executionBlockVotes} votes. Nominations continue; a later nominee needs more votes to replace them.`
                : s.executionBlockTied
                  ? "The leading nomination votes are tied, so nobody is on the block. Nominations continue."
                  : "Choose a player to nominate. The top vote getter is executed when nominations close.";
    }
    const projectedInfo = isCannibal ? info.map(projectCannibalInfo) : info;
    // Uses the role the player sees, so it can't reveal a Drunk or Lunatic.
    const shownRoleHooks = roleHooks.get(p.role);
    const mayActAtNight =
      p.role === "cannibal" ||
      Boolean(shownRoleHooks?.nightChoice ?? shownRoleHooks?.nightChoiceFor);
    return {
      role: {
        id: p.role,
        name: role.name,
        team: role.team,
        ability: isCannibal
          ? `${role.ability} You are not told which character's ability you have. Choices are shown without explanation, and information you receive is labeled “Your information” below.`
          : role.ability,
      },
      mayActAtNight,
      information: isCannibal ? projectedInfo : [...new Set(projectedInfo)],
      prompt,
      actions,
    };
  }
  const ruleset: GameRuleset = {
    id,
    name,
    version,
    minPlayers,
    maxPlayers,
    storytellerAI: {
      roles: roles.map(({ id, name, team, ability, outsiderAdjustment }) => ({
        id,
        name,
        team,
        ability,
        outsiderAdjustment,
      })),
      setupCounts: counts,
      generateLineupCandidates,
      isValidLineup,
    },
    createInitialState(
      participants,
      random,
      options?: GameInitializationOptions,
    ) {
      const n = participants.length,
        setup = counts[n];
      if (!setup)
        throw new Error(
          `${name} supports ${minPlayers}–${maxPlayers} players.`,
        );
      let [nt, no] = setup;
      const [, , nm] = setup;
      const chosen = options?.roleLineup ? [...options.roleLineup] : [];
      if (options?.roleLineup) {
        if (!isValidLineup(n, chosen)) {
          throw new Error(`The selected ${name} lineup is invalid.`);
        }
      } else {
        for (let i = 0; i < nm; i++)
          chosen.push(
            pick(
              byTeam("Minion").filter((x) => !chosen.includes(x)),
              random,
            ),
          );
        chosen.push(...selectDemons(random, setup[3]));
        const adjustment = chooseOutsiderAdjustment(chosen, nt, no, random);
        if (adjustment === undefined)
          throw new Error(`Could not generate a legal ${name} lineup.`);
        no += adjustment;
        nt -= adjustment;
        for (let i = 0; i < nt; i++)
          chosen.push(
            pick(
              byTeam("Townsfolk").filter((x) => !chosen.includes(x)),
              random,
            ),
          );
        for (let i = 0; i < no; i++)
          chosen.push(
            pick(
              byTeam("Outsider").filter((x) => !chosen.includes(x)),
              random,
            ),
          );
        if (!isValidLineup(n, chosen)) {
          throw new Error(`Could not generate a legal ${name} lineup.`);
        }
      }
      const assigned = shuffle(chosen, random);
      const players = participants.map((u, i) => {
        const realRole = assigned[i];
        let role = realRole,
          drunkAs: string | undefined;
        if (realRole === "drunk") {
          const availableBeliefs = byTeam("Townsfolk").filter(
            (townsfolk) => !chosen.includes(townsfolk),
          );
          const legalBeliefs = availableBeliefs.length
            ? availableBeliefs
            : byTeam("Townsfolk");
          drunkAs = legalBeliefs.includes(options?.drunkBelievedRole ?? "")
            ? options!.drunkBelievedRole!
            : pick(legalBeliefs, random);
          role = drunkAs;
        }
        const definition = roleMap[realRole];
        const player = {
          id: u.id,
          name: u.displayName,
          isHost: u.isHost,
          isBot: u.isBot === true,
          avatar: u.avatar,
          alive: true,
          role,
          realRole,
          team: definition.team,
          drunkAs,
          poisoned: false,
          onceUsed: false,
          ghostVote: true,
          info: [],
          redHerring: false,
        } as P;
        return player;
      });
      const goodPlayers = players.filter(
        (player) => alignmentOf(player) === "Good",
      );
      const requestedRedHerring = goodPlayers.find(
        (player) => player.id === options?.redHerringPlayerId,
      );
      const redHerring =
        requestedRedHerring ??
        (goodPlayers.length ? pick(goodPlayers, random) : undefined);
      if (redHerring) redHerring.redHerring = true;
      const requestedSeatingOrder = options?.seatingOrder;
      const seatingOrder =
        requestedSeatingOrder?.length === players.length &&
        new Set(requestedSeatingOrder).size === players.length &&
        players.every((player) => requestedSeatingOrder.includes(player.id))
          ? requestedSeatingOrder
          : null;
      const s: S = {
        players,
        order: seatingOrder
          ? [...seatingOrder]
          : shuffle(
              players.map((x) => x.id),
              random,
            ),
        day: 0,
        phase: "night",
        dayStage: null,
        nominationStage: null,
        nominationEndsAt: null,
        discussionEndsAt: null,
        voteTurnEndsAt: null,
        firstNight: true,
        queue: [],
        current: null,
        attackResolved: false,
        nightDeaths: [],
        newDemonIds: [],
        nightPicks: {},
        priorExecution: null,
        executedToday: false,
        nominations: [],
        nominationResults: [],
        executionBlock: null,
        executionBlockVotes: 0,
        executionBlockTied: false,
        nominatedBy: [],
        botNominationsDecided: [],
        botVotesDecided: [],
        votes: {},
        voteChoices: {},
        voteOrder: [],
        voteCursor: 0,
        currentVoterId: null,
        currentNominee: null,
        nominationCursor: null,
        nominationUsed: false,
        virginSpent: false,
        notices: [],
        winner: null,
        endReason: null,
        demonBluffs: (() => {
          const rolesInPlay = new Set(
            players.map((player) =>
              player.realRole === "drunk" ? player.drunkAs : player.realRole,
            ),
          );
          const available = byTeam("Townsfolk").filter(
            (role) => !rolesInPlay.has(role),
          );
          const requested = options?.demonBluffs;
          if (
            requested?.length === 3 &&
            new Set(requested).size === 3 &&
            requested.every((role) => available.includes(role))
          )
            return [...requested];
          return shuffle(available, random).slice(0, 3);
        })(),
        aiEnabled: options?.aiEnabled === true,
      };
      for (const player of players)
        initializePlayer?.(player, s, random, options);
      afterSetup?.(s, random, options);
      queueNight(s, random, options?.storytellerDecisions);
      return state(s);
    },
    applyCommand(
      current,
      actor,
      command,
      random,
      storytellerDecisions,
    ): GameTransition {
      const s = JSON.parse(JSON.stringify(current.secretState)) as S;
      if (storytellerDecisions?.aiFailed) s.aiEnabled = false;
      s.nominationStage ??= s.currentNominee ? "voting" : null;
      if (
        s.currentNominee &&
        (s.nominationStage === "accusation" ||
          s.nominationStage === "defense" ||
          s.nominationStage === "countdown")
      )
        s.nominationStage = "accusation-defense";
      s.nominationEndsAt ??= null;
      s.attackResolved ??= false;
      s.nightDeaths ??= [];
      s.newDemonIds ??= [];
      s.nominationResults ??= [];
      s.executionBlock ??= null;
      s.executionBlockVotes ??= 0;
      s.executionBlockTied ??= false;
      if (!s.voteChoices)
        s.voteChoices = Object.fromEntries(
          Object.entries(s.votes ?? {}).map(([id, vote]) => [
            id,
            vote ? "yes" : "no",
          ]),
        );
      s.voteOrder ??= [];
      s.voteCursor ??= 0;
      s.currentVoterId ??= null;
      if (s.currentNominee && !s.voteOrder.length) {
        const nomineeSeat = s.order.indexOf(s.currentNominee);
        s.voteOrder = s.order
          .slice(nomineeSeat + 1)
          .concat(s.order.slice(0, nomineeSeat + 1));
      }
      if (
        s.currentNominee &&
        s.nominationStage === "voting" &&
        !s.currentVoterId
      )
        advanceVoteCursor(s);
      s.botNominationsDecided ??= [];
      s.botVotesDecided ??= [];
      if (
        s.currentNominee &&
        s.nominationStage === "voting" &&
        s.voteTurnEndsAt == null
      )
        s.voteTurnEndsAt = Date.now() - 1;
      const p = s.players.find((x) => x.id === actor.id);
      if (!p) fail("NOT_PLAYER", "You are not in this game.");
      refreshPukkaPoison(s);
      if (command.type === "DAY_ROLE_CLAIM") {
        const role = roles.find(({ id }) => id === command.roleId);
        const claim = role && roleHooks.get(role.id)?.publicClaim;
        if (
          s.phase !== "day" ||
          !registersAlive(p) ||
          !role ||
          !claim ||
          p.publicClaimDays?.[role.id] === s.day ||
          s.duskChoiceDeadline !== undefined
        )
          fail("NOT_ALLOWED", "This public claim is unavailable.");
        const gossipText =
          role.id === "gossip" && typeof command.statementText === "string"
            ? command.statementText.trim()
            : "";
        const target = s.players.find(
          ({ id }) => id === command.targetPlayerId,
        );
        const statement = claim
          .options(roles)
          .find(({ id }) => id === command.characterId);
        if (role.id === "gossip" && (!gossipText || gossipText.length > 500))
          fail("BAD_TARGET", "Enter a Gossip statement up to 500 characters.");
        if (role.id !== "gossip" && (!target || !statement))
          fail("BAD_TARGET", "Choose a player and a statement.");
        (p.publicClaimDays ??= {})[role.id] = s.day;
        s.notices.push(
          role.id === "gossip"
            ? `${p.name} gossiped: “${gossipText}”`
            : `${p.name} claimed ${role.name}: ${target!.name} is ${statement!.label}.`,
        );
        if (p.realRole === role.id)
          claim.resolve({
            s,
            p,
            target: target ?? p,
            statement: gossipText || statement!.id,
            random,
            storytellerDecisions,
            services: roleServices,
          });
        return {
          state: state(s),
          eventType: "public_role_claim",
          eventPayload: { actorId: p.id, roleId: role.id },
        };
      }
      if (command.type === "DAY_ROLE_CHOOSE") {
        const choice = roleHooks.get(p.realRole)?.dayChoice;
        if (s.phase !== "day" || !choice?.pending({ s, p }))
          fail("NOT_YOUR_TURN", "There is no day choice waiting for you.");
        const target = alive(s).find(({ id }) => id === command.targetPlayerId);
        if (!target) fail("BAD_TARGET", "Choose a living player.");
        choice.resolve({
          s,
          p,
          target,
          random,
          storytellerDecisions,
          services: roleServices,
        });
        if (s.duskChoiceDeadline !== undefined)
          startNight(s, random, storytellerDecisions);
        return {
          state: state(s),
          eventType: "day_role_choice",
          eventPayload: { actorId: p.id, targetId: target.id },
        };
      }
      if (command.type === "NIGHT_CHOOSE") {
        if (s.phase !== "night" || s.current?.playerId !== p.id)
          fail("NOT_YOUR_TURN", "There is no night action waiting for you.");
        const task = s.current;
        const k = task.kind;
        const choice = nightChoice(s, p, k);
        if (!choice)
          fail("NOT_YOUR_TURN", "There is no night choice waiting for you.");
        const context = {
          s,
          p,
          random,
          storytellerDecisions,
          services: roleServices,
        };
        if (command.pass === true) {
          if (!choice.passLabel || choice.canPass?.({ s, p }) === false)
            fail("BAD_TARGET", "This night action cannot be skipped.");
          choice.onPass?.(context);
        } else if (choice.characterOnly && choice.characterChoice) {
          const character = roles.find(
            (role) => role.id === command.characterId,
          );
          if (!character)
            fail("BAD_TARGET", "Choose a character on this script.");
          const target = s.players.find(
            ({ realRole }) => realRole === character.id,
          );
          if (target && !choice.handlesTargetEffects)
            chooseNightTarget(s, p, target);
          choice.characterChoice({ ...context, character, target });
        } else {
          const target = s.players.find((x) => x.id === command.targetPlayerId);
          if (!target) fail("BAD_TARGET", "That player is not in this game.");
          if (!choice.allowSelf && target.id === p.id)
            fail("BAD_TARGET", "Choose another player.");

          const legalTargets = nightTargets(s, p, choice);
          if (!legalTargets.includes(target))
            fail("BAD_TARGET", "That player is not eligible for this action.");
          if (choice.characterChoice) {
            const character = roles.find(
              (role) => role.id === command.characterId,
            );
            if (!character)
              fail("BAD_TARGET", "Choose a character on this script.");
            if (!choice.handlesTargetEffects) chooseNightTarget(s, p, target);
            choice.characterChoice({ ...context, character, target });
          } else {
            const targets: [P, ...P[]] = [target];
            if (choice.targetCount === 2) {
              const second = s.players.find(
                (x) => x.id === command.secondTargetPlayerId,
              );
              if (!second || second.id === target.id)
                fail("BAD_TARGET", "Choose two different players.");
              if (!legalTargets.includes(second))
                fail(
                  "BAD_TARGET",
                  "That player is not eligible for this action.",
                );
              targets.push(second);
            }

            if (!choice.handlesTargetEffects)
              for (const selected of targets) chooseNightTarget(s, p, selected);
            if (choice.resolve) choice.resolve({ ...context, targets });
            else s.nightPicks[p.id] = [target.id];
          }
        }
        refreshPukkaPoison(s);
        advanceNight(s, random, storytellerDecisions);
        return {
          state: state(s),
          eventType: "night_action",
          eventPayload: { kind: k, actorId: p.id },
        };
      }
      if (command.type === "OPEN_NOMINATIONS") {
        if (
          s.phase !== "day" ||
          s.currentNominee ||
          s.dayStage !== "discussion"
        )
          fail("INVALID_PHASE", "Nominations cannot be opened right now.");
        const deadline = s.discussionEndsAt ?? 0;
        if (!actor.isHost && Date.now() < deadline)
          fail(
            "HOST_REQUIRED",
            "Only the host can start nominations before the discussion timer ends.",
          );
        s.dayStage = "nominations";
        s.discussionEndsAt = null;
        s.notices.push("The discussion timer ends. Nominations are now open.");
        return {
          state: state(s),
          eventType: "nominations_opened",
          eventPayload: { day: s.day },
        };
      }
      if (command.type === "BOT_SKIP_NOMINATION") {
        if (
          !actor.isBot ||
          !p.isBot ||
          !registersAlive(p) ||
          s.phase !== "day" ||
          s.currentNominee ||
          (s.dayStage ?? "nominations") !== "nominations" ||
          s.botNominationsDecided.includes(p.id) ||
          s.nominatedBy.includes(p.id)
        )
          fail(
            "INVALID_BOT_ACTION",
            "This bot cannot pass on a nomination now.",
          );
        s.botNominationsDecided.push(p.id);
        s.notices.push(`${p.name} decided not to nominate today.`);
        return {
          state: state(s),
          eventType: "bot_nomination_passed",
          eventPayload: { botId: p.id },
        };
      }
      if (command.type === "NOMINATE") {
        if (
          s.phase !== "day" ||
          !registersAlive(p) ||
          s.executedToday ||
          s.currentNominee ||
          (s.dayStage ?? "nominations") !== "nominations"
        )
          fail("INVALID_PHASE", "Nominations are not open right now.");
        const target = s.players.find((x) => x.id === command.nomineeId);
        if (
          !target ||
          s.nominatedBy.includes(p.id) ||
          s.nominations.includes(target.id)
        )
          fail("INVALID_NOMINATION", "That nomination is not allowed.");
        s.nominatedBy.push(p.id);
        if (p.isBot && !s.botNominationsDecided.includes(p.id))
          s.botNominationsDecided.push(p.id);
        s.nominations.push(target.id);
        s.currentNominee = target.id;
        s.nominationStage = "accusation-defense";
        s.nominationEndsAt = Date.now() + 120_000;
        s.voteTurnEndsAt = null;
        s.currentVoterId = null;
        s.botVotesDecided = [];
        s.nominationCursor = p.id;
        s.votes = {};
        s.voteChoices = {};
        const nomineeSeat = s.order.indexOf(target.id);
        s.voteOrder = s.order
          .slice(nomineeSeat + 1)
          .concat(s.order.slice(0, nomineeSeat + 1));
        s.voteCursor = 0;
        s.notices.push(
          `${p.name} nominated ${target.name}${registersAlive(target) ? "" : " (dead)"}.`,
        );
        if (
          roleHooks.get(target.realRole)?.executesNominator?.({
            s,
            p: target,
            nominator: p,
            random,
            storytellerDecisions,
            services: roleServices,
          })
        ) {
          s.executedToday = true;
          kill(s, p, "execution", random, storytellerDecisions);
          resolveFinalDay(s, p);
          s.currentNominee = null;
          s.currentVoterId = null;
          s.voteOrder = [];
          s.voteCursor = 0;
          s.nominationStage = null;
          s.nominationEndsAt = null;
          s.voteTurnEndsAt = null;
          s.notices.push(
            `${p.name} was executed immediately after nominating ${target.name}, the ${roleMap[target.realRole].name}${registersAlive(p) ? ", and survived" : ""}.`,
          );
          checkWin(s);
          if (!s.winner) startNight(s, random, storytellerDecisions);
        }
        return {
          state: state(s),
          eventType: "nomination",
          eventPayload: { nomineeId: target.id, by: p.id },
        };
      }
      if (command.type === "ADVANCE_NOMINATION") {
        if (s.nominationStage === "accusation-defense" && !actor.isHost)
          fail("HOST_REQUIRED", "Only the host can start the vote.");
        if (
          s.phase !== "day" ||
          !s.currentNominee ||
          (s.nominationStage !== "accusation-defense" &&
            s.nominationStage !== "vote-countdown")
        )
          fail(
            "INVALID_PHASE",
            "There is no nomination phase waiting to advance.",
          );
        if (
          command.nomineeId !== s.currentNominee ||
          command.stage !== s.nominationStage
        )
          fail(
            "NOMINATION_STAGE_CHANGED",
            "This nomination stage has already changed.",
          );
        if (s.nominationStage === "accusation-defense") {
          s.nominationStage = "vote-countdown";
          s.nominationEndsAt = Date.now() + 5_000;
          s.voteTurnEndsAt = null;
        } else {
          if (Date.now() < (s.nominationEndsAt ?? 0))
            fail(
              "NOMINATION_TIMER_ACTIVE",
              "The five-second vote buffer is still running.",
            );
          s.nominationStage = "voting";
          s.nominationEndsAt = null;
          s.voteCursor = 0;
          advanceVoteCursor(s);
          s.voteTurnEndsAt = Date.now() + 3_000;
          s.notices.push("The vote begins.");
        }
        return {
          state: state(s),
          eventType: "nomination_stage_advanced",
          eventPayload: {
            nomineeId: s.currentNominee,
            stage: s.nominationStage,
          },
        };
      }
      if (command.type === "VOTE") {
        const voterIndex = s.voteOrder.indexOf(p.id);
        if (
          s.phase !== "day" ||
          !s.currentNominee ||
          (s.nominationStage !== "voting" &&
            s.nominationStage !== "vote-countdown") ||
          voterIndex < s.voteCursor ||
          (!registersAlive(p) && !p.ghostVote)
        )
          fail(
            "INVALID_VOTE",
            "Your seat has already been passed, or you are not eligible to vote.",
          );
        if (command.vote !== true && command.vote !== false)
          fail("INVALID_VOTE", "Raise or lower your hand to vote.");
        if (
          typeof command.nomineeId === "string" &&
          command.nomineeId !== s.currentNominee
        )
          fail("VOTE_CHANGED", "That nomination has already moved on.");
        const masterId = s.nightPicks[p.id]?.[0];
        if (
          command.vote === true &&
          p.realRole === "butler" &&
          registersAlive(p) &&
          abilityWorks(p) &&
          (!masterId || s.votes[masterId] !== true)
        )
          fail(
            "BUTLER_VOTE",
            "You may raise your hand only when your Master has their hand raised or has already voted yes.",
          );
        if (command.vote) {
          s.voteChoices[p.id] = "yes";
          s.votes[p.id] = true;
        } else {
          delete s.voteChoices[p.id];
          delete s.votes[p.id];
        }
        if (p.isBot) {
          s.botVotesDecided ??= [];
          if (!s.botVotesDecided.includes(p.id)) s.botVotesDecided.push(p.id);
        }
        return {
          state: state(s),
          eventType: "vote",
          eventPayload: { actorId: p.id, raised: command.vote },
        };
      }
      if (command.type === "ADVANCE_VOTE") {
        if (s.phase !== "day" || !s.currentNominee || !s.currentVoterId)
          fail("INVALID_PHASE", "There is no active vote seat to pass.");
        if (
          typeof command.nomineeId === "string" &&
          command.nomineeId !== s.currentNominee
        )
          fail("VOTE_CHANGED", "That nomination has already moved on.");
        if (
          typeof command.playerId === "string" &&
          command.playerId !== s.currentVoterId
        )
          fail("VOTE_SEAT_PASSED", "That vote seat has already been passed.");
        if (s.nominationStage !== "voting")
          fail(
            "VOTE_TIMER_ACTIVE",
            "The five-second buffer must finish before the vote sweep starts.",
          );
        if (Date.now() < (s.voteTurnEndsAt ?? 0))
          fail("VOTE_TIMER_ACTIVE", "The current seat is still being counted.");
        const passedId = s.currentVoterId;
        const passed = s.players.find((player) => player.id === passedId);
        if (
          passed &&
          !registersAlive(passed) &&
          passed.ghostVote &&
          s.votes[passedId]
        )
          passed.ghostVote = false;
        const wasRaised = Boolean(s.votes[passedId]);
        s.voteCursor++;
        advanceVoteCursor(s);
        if (!s.currentVoterId) settleVote(s, s.currentNominee);
        else s.voteTurnEndsAt = Date.now() + 3000;
        return {
          state: state(s),
          eventType: "vote_seat_passed",
          eventPayload: { playerId: passedId, raised: wasRaised },
        };
      }
      if (command.type === "SLAYER_SHOT") {
        if (
          !roleMap.slayer ||
          s.phase !== "day" ||
          !registersAlive(p) ||
          ((p.role === "slayer" || p.abilityRole === "slayer") && p.onceUsed)
        )
          fail("SLAYER_UNAVAILABLE", "Your Slayer ability is unavailable.");
        const target = s.players.find((x) => x.id === command.targetPlayerId);
        if (!target) fail("BAD_TARGET", "That player is not in this game.");
        const isSlayer = p.role === "slayer" || p.abilityRole === "slayer";
        if (isSlayer) p.onceUsed = true;
        const slayWorks = isSlayer && abilityWorks(p);
        const isDemon =
          slayWorks &&
          target.alive &&
          (target.team === "Demon" ||
            (target.realRole === "recluse" &&
              abilityWorks(target) &&
              (storytellerDecisions?.slayerRecluseAsDemon ?? random() < 0.5)));
        if (slayWorks && isDemon) kill(s, target, "slayer", random);
        s.notices.push(
          `${p.name} ${p.realRole === "cannibal" ? "made a public ability choice on" : "used the Slayer ability on"} ${target.name}${isDemon && !registersAlive(target) ? " and they died" : ""}.`,
        );
        checkWin(s);
        return {
          state: state(s),
          eventType: "slayer_shot",
          eventPayload: { actorId: p.id },
        };
      }
      if (command.type === "CLOSE_NOMINATIONS") {
        if (
          !actor.isHost ||
          s.phase !== "day" ||
          s.currentNominee ||
          (s.dayStage ?? "nominations") !== "nominations"
        )
          fail(
            "NOT_ALLOWED",
            "Only the room creator can close nominations after they have opened.",
          );
        if (s.duskChoiceDeadline !== undefined) {
          if (Date.now() < s.duskChoiceDeadline)
            fail(
              "NOT_ALLOWED",
              "A player has a choice to make before night can start.",
            );
          startNight(s, random, storytellerDecisions);
          return {
            state: state(s),
            eventType: "night_started",
            eventPayload: { day: s.day },
          };
        }
        if (s.executionBlock) {
          const target = s.players.find((x) => x.id === s.executionBlock)!;
          if (target.alive || roleMap.zombuul) {
            const wasRegisteredAlive = registersAlive(target);
            s.executedToday = true;
            kill(s, target, "execution", random, storytellerDecisions);
            resolveFinalDay(s, target);
            s.notices.push(
              `${target.name} is executed with ${s.executionBlockVotes} votes${wasRegisteredAlive && registersAlive(target) ? " and survives" : ""}.`,
            );
            checkWin(s);
          } else
            s.notices.push(
              `${target.name} was on the block but is already dead; no execution occurs.`,
            );
        } else
          s.notices.push(
            s.executionBlockTied
              ? "No execution occurs because the leading vote was tied."
              : "No execution occurs today.",
          );
        if (!s.winner) startNight(s, random, storytellerDecisions);
        return {
          state: state(s),
          eventType: s.executedToday ? "execution" : "night_started",
          eventPayload: {
            day: s.day,
            executed: s.executedToday,
          } as unknown as JsonValue,
        };
      }
      fail("UNKNOWN_COMMAND", "That game action is not supported.");
    },
    projectPublicState(secret) {
      return makePublic(
        JSON.parse(JSON.stringify(secret)) as S,
      ) as unknown as JsonValue;
    },
    projectPrivateState(secret, id) {
      return project(JSON.parse(JSON.stringify(secret)) as S, id);
    },
  };

  return { ruleset, canonicalLineup, isValidLineup, generateLineupCandidates };
}
