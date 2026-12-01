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
  if (!scoredLineups.length) throw new Error("No scored lineups were provided.");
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

  const availableDemons = [...new Set(scoredLineups.flatMap(({ lineup }) => lineup.filter((id) => demonIds.has(id))))];
  const leastPlayedDemonCount = Math.min(...availableDemons.map((id) => demonCounts.get(id) ?? 0));
  const leastPlayedDemons = availableDemons.filter((id) => (demonCounts.get(id) ?? 0) === leastPlayedDemonCount);
  const selectedDemon = leastPlayedDemons.length ? pick(leastPlayedDemons, random) : undefined;
  const demonCandidates = selectedDemon
    ? scoredLineups.filter(({ lineup }) => lineup.includes(selectedDemon))
    : scoredLineups;
  const roleCountsByTeam = new Map<string, number>();
  for (const role of roles) roleCountsByTeam.set(role.team, (roleCountsByTeam.get(role.team) ?? 0) + 1);

  const balancedCandidates = demonCandidates.map((candidate) => {
    const balanceScore = candidate.lineup.reduce((total, id) => {
      const role = roleById.get(id);
      if (!role) return total;
      const teamRoleCount = roleCountsByTeam.get(role.team) ?? 1;
      const expected = Math.max(1, (teamSlotCounts.get(role.team) ?? 0) / teamRoleCount);
      const actual = playedCounts.get(id) ?? 0;
      return total + Math.max(-1, Math.min(1, (expected - actual) / expected));
    }, 0);
    return { ...candidate, balanceScore };
  });

  const bestBalanceScore = Math.max(...balancedCandidates.map((candidate) => candidate.balanceScore));
  const balanceShortlist = balancedCandidates.filter((candidate) => candidate.balanceScore >= bestBalanceScore - 0.5);
  balanceShortlist.sort((a, b) => b.score - a.score);
  return pick(balanceShortlist.slice(0, Math.max(1, Math.ceil(balanceShortlist.length / 3))), random).lineup;
}
