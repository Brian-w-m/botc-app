type LineupRole = { id: string; team: string };
type ScoredLineup = { score: number; lineup: string[] };

function pick<T>(values: T[], random: () => number) {
  return values[Math.floor(random() * values.length)];
}

/** Applies shared role exposure balancing to any script's scored legal lineups. */
export function chooseBalancedLineup({
  scoredLineups,
  roles,
  recentLineups,
  random,
}: {
  scoredLineups: ScoredLineup[];
  roles: LineupRole[];
  recentLineups: string[][];
  random: () => number;
}) {
  if (!scoredLineups.length)
    throw new Error("No scored lineups were provided.");
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const demonRoles = roles.filter((role) => role.team === "Demon");
  const demonIds = new Set(demonRoles.map((role) => role.id));
  const demonCounts = new Map(demonRoles.map((role) => [role.id, 0]));
  const playedCounts = new Map(roles.map((role) => [role.id, 0]));
  const teamSlotCounts = new Map<string, number>();

  for (const lineup of recentLineups) {
    for (const id of lineup) {
      const role = roleById.get(id);
      if (!role) continue;
      playedCounts.set(id, (playedCounts.get(id) ?? 0) + 1);
      teamSlotCounts.set(role.team, (teamSlotCounts.get(role.team) ?? 0) + 1);
      if (demonIds.has(id)) demonCounts.set(id, (demonCounts.get(id) ?? 0) + 1);
    }
  }

  const availableDemons = [
    ...new Set(
      scoredLineups.flatMap(({ lineup }) =>
        lineup.filter((id) => demonIds.has(id)),
      ),
    ),
  ];
  const leastPlayedDemonCount = Math.min(
    ...availableDemons.map((id) => demonCounts.get(id) ?? 0),
  );
  const leastPlayedDemons = availableDemons.filter(
    (id) => (demonCounts.get(id) ?? 0) === leastPlayedDemonCount,
  );
  const selectedDemon = leastPlayedDemons.length
    ? pick(leastPlayedDemons, random)
    : undefined;
  const demonCandidates = selectedDemon
    ? scoredLineups.filter(({ lineup }) => lineup.includes(selectedDemon))
    : scoredLineups;
  const roleCountsByTeam = new Map<string, number>();
  for (const role of roles)
    roleCountsByTeam.set(role.team, (roleCountsByTeam.get(role.team) ?? 0) + 1);

  const balancedCandidates = demonCandidates.map((candidate) => ({
    ...candidate,
    balanceScore: getRoleExposureScore(
      candidate.lineup,
      roleById,
      roleCountsByTeam,
      playedCounts,
      teamSlotCounts,
    ),
  }));

  const bestBalanceScore = Math.max(
    ...balancedCandidates.map((candidate) => candidate.balanceScore),
  );
  const balanceShortlist = balancedCandidates.filter(
    (candidate) => candidate.balanceScore >= bestBalanceScore - 0.5,
  );
  balanceShortlist.sort((a, b) => b.score - a.score);
  return pick(
    balanceShortlist.slice(
      0,
      Math.max(1, Math.ceil(balanceShortlist.length / 3)),
    ),
    random,
  ).lineup;
}

export function generateSingleRoleSwapCandidates({
  lineup,
  roles,
  isLegal,
}: {
  lineup: string[];
  roles: LineupRole[];
  isLegal: (candidate: string[]) => boolean;
}) {
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const candidates = new Map<string, string[]>([
    [[...lineup].sort().join(","), lineup],
  ]);
  for (let index = 0; index < lineup.length; index++) {
    const currentRole = roleById.get(lineup[index]);
    if (!currentRole || currentRole.team === "Demon") continue;
    for (const replacement of roles) {
      if (
        replacement.team !== currentRole.team ||
        lineup.includes(replacement.id)
      )
        continue;
      const candidate = [...lineup];
      candidate[index] = replacement.id;
      if (isLegal(candidate))
        candidates.set([...candidate].sort().join(","), candidate);
    }
  }
  return [...candidates.values()];
}

/** Uses at most one role swap to tip a lineup away from its favored team. */
export function chooseOppositeFavoredLineup({
  assessedLineups,
  originalLineup,
  roles,
  recentLineups,
  random,
}: {
  assessedLineups: Array<{ goodAdvantage: number; lineup: string[] }>;
  originalLineup: string[];
  roles: LineupRole[];
  recentLineups: string[][];
  random: () => number;
}) {
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const playedCounts = new Map(roles.map((role) => [role.id, 0]));
  const teamSlotCounts = new Map<string, number>();
  for (const lineup of recentLineups) {
    for (const id of lineup) {
      const role = roleById.get(id);
      if (!role) continue;
      playedCounts.set(id, (playedCounts.get(id) ?? 0) + 1);
      teamSlotCounts.set(role.team, (teamSlotCounts.get(role.team) ?? 0) + 1);
    }
  }
  const roleCountsByTeam = new Map<string, number>();
  for (const role of roles)
    roleCountsByTeam.set(role.team, (roleCountsByTeam.get(role.team) ?? 0) + 1);
  const assessedWithBalance = assessedLineups.map((candidate) => ({
    ...candidate,
    balanceScore: getRoleExposureScore(
      candidate.lineup,
      roleById,
      roleCountsByTeam,
      playedCounts,
      teamSlotCounts,
    ),
  }));
  const originalKey = [...originalLineup].sort().join(",");
  const original = assessedWithBalance.find(
    (candidate) => [...candidate.lineup].sort().join(",") === originalKey,
  );
  if (!original)
    throw new Error(
      "The final balance review did not score the original lineup.",
    );
  const favoredTeam = getFavoredTeam(original.goodAdvantage);
  if (favoredTeam === "balanced") {
    return {
      lineup: originalLineup,
      favoredTeam,
      originalGoodAdvantage: original.goodAdvantage,
      finalGoodAdvantage: original.goodAdvantage,
      adjusted: false,
    };
  }
  const targetTeam = favoredTeam === "good" ? "evil" : "good";
  const eligible = assessedWithBalance.filter(
    (candidate) =>
      [...candidate.lineup].sort().join(",") !== originalKey &&
      candidate.balanceScore >= original.balanceScore - 0.5 &&
      getFavoredTeam(candidate.goodAdvantage) === targetTeam,
  );
  if (!eligible.length) {
    return {
      lineup: originalLineup,
      favoredTeam,
      originalGoodAdvantage: original.goodAdvantage,
      finalGoodAdvantage: original.goodAdvantage,
      adjusted: false,
    };
  }
  const closestToEven =
    targetTeam === "good"
      ? Math.min(...eligible.map((candidate) => candidate.goodAdvantage))
      : Math.max(...eligible.map((candidate) => candidate.goodAdvantage));
  const best = eligible.filter(
    (candidate) => candidate.goodAdvantage === closestToEven,
  );
  const selected = pick(best, random);
  return {
    lineup: selected.lineup,
    favoredTeam,
    targetTeam,
    originalGoodAdvantage: original.goodAdvantage,
    finalGoodAdvantage: selected.goodAdvantage,
    adjusted: true,
  };
}

function getFavoredTeam(goodAdvantage: number): "good" | "evil" | "balanced" {
  if (goodAdvantage > 52) return "good";
  if (goodAdvantage < 48) return "evil";
  return "balanced";
}

function getRoleExposureScore(
  lineup: string[],
  roleById: Map<string, LineupRole>,
  roleCountsByTeam: Map<string, number>,
  playedCounts: Map<string, number>,
  teamSlotCounts: Map<string, number>,
) {
  return lineup.reduce((total, id) => {
    const role = roleById.get(id);
    if (!role) return total;
    const teamRoleCount = roleCountsByTeam.get(role.team) ?? 1;
    const expected = Math.max(
      1,
      (teamSlotCounts.get(role.team) ?? 0) / teamRoleCount,
    );
    const actual = playedCounts.get(id) ?? 0;
    return total + Math.max(-1, Math.min(1, (expected - actual) / expected));
  }, 0);
}
