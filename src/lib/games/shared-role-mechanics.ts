export type SharedRolePlayer = {
  id: string;
  realRole: string;
  team: string;
  alive: boolean;
  poisoned: boolean;
};

export type SharedRoleTeam = "Townsfolk" | "Outsider" | "Minion" | "Demon";

export function sharedOutsiderSetupModifier({
  minionRoleIds,
  demonRoleId,
  demonModifiers = {},
}: {
  minionRoleIds: readonly string[];
  demonRoleId?: string;
  demonModifiers?: Readonly<Record<string, number>>;
}) {
  return (
    (minionRoleIds.includes("baron") ? 2 : 0) +
    (demonModifiers[demonRoleId ?? ""] ?? 0)
  );
}

/** Shared status rule used by both scripts; script-specific false-belief roles are supplied by the caller. */
export function sharedAbilityWorks(
  player: Pick<SharedRolePlayer, "realRole" | "poisoned">,
  impairedRoles: readonly string[] = ["drunk"],
) {
  return !player.poisoned && !impairedRoles.includes(player.realRole);
}

/** Registration rules shared by the Trouble Brewing and Madness Brewing scripts. */
export function sharedRegistersAs(
  player: SharedRolePlayer,
  team: SharedRoleTeam,
  random: () => number,
) {
  if (player.poisoned) return player.team === team;
  if (player.realRole === "recluse") {
    if (team === "Minion" || team === "Demon") return random() < 0.5;
    if (team === "Outsider") return random() >= 0.5;
    return player.team === team;
  }
  if (player.realRole === "spy") {
    if (team === "Minion") return player.team === "Minion" && random() >= 0.75;
    if (team === "Townsfolk" || team === "Outsider") {
      if (player.team === "Minion") return random() < 0.75;
      if (player.team === "Townsfolk" || player.team === "Outsider")
        return team === player.team || random() < 0.75;
    }
  }
  return player.team === team;
}

export function sharedRegistersAsEvil(
  player: SharedRolePlayer,
  random: () => number,
  decision?: boolean,
) {
  if (player.poisoned)
    return player.team === "Minion" || player.team === "Demon";
  if (player.realRole === "recluse") return decision ?? random() < 0.5;
  if (player.realRole === "spy")
    return player.team === "Minion" ? (decision ?? random() >= 0.75) : false;
  return player.team === "Minion" || player.team === "Demon";
}

export function sharedFortuneTellerResult({
  targets,
  demonRoleIds,
  redHerringIds = [],
  impaired,
  goodMayRegisterAsDemon = false,
  recluseMayRegisterAsDemon = true,
  resultOverride,
  random,
}: {
  targets: readonly SharedRolePlayer[];
  demonRoleIds: readonly string[];
  redHerringIds?: readonly string[];
  impaired: boolean;
  goodMayRegisterAsDemon?: boolean;
  recluseMayRegisterAsDemon?: boolean;
  resultOverride?: boolean;
  random: () => number;
}) {
  if (impaired) return resultOverride ?? random() < 0.5;
  if (
    targets.some(
      (player) =>
        demonRoleIds.includes(player.realRole) ||
        redHerringIds.includes(player.id),
    )
  )
    return true;
  const possibleFalsePositive = targets.some(
    (player) =>
      (recluseMayRegisterAsDemon &&
        player.realRole === "recluse" &&
        !player.poisoned) ||
      (goodMayRegisterAsDemon &&
        (player.team === "Townsfolk" || player.team === "Outsider")),
  );
  return possibleFalsePositive ? (resultOverride ?? random() < 0.5) : false;
}

export function sharedSlayerTargetIsDemon({
  target,
  demonRoleIds,
  slayerAbilityWorks,
  recluseAsDemon,
  random,
}: {
  target: SharedRolePlayer;
  demonRoleIds: readonly string[];
  slayerAbilityWorks: boolean;
  recluseAsDemon?: boolean;
  random: () => number;
}) {
  if (!slayerAbilityWorks || !target.alive) return false;
  if (demonRoleIds.includes(target.realRole)) return true;
  return (
    target.realRole === "recluse" &&
    !target.poisoned &&
    (recluseAsDemon ?? random() < 0.5)
  );
}

export function sharedMayorWinsAtThree({
  players,
  executedToday,
  hasMayorAbility = (player) => player.realRole === "mayor",
}: {
  players: readonly SharedRolePlayer[];
  executedToday: boolean;
  hasMayorAbility?: (player: SharedRolePlayer) => boolean;
}) {
  return (
    !executedToday &&
    players.filter((player) => player.alive).length === 3 &&
    players.some(
      (player) => hasMayorAbility(player) && player.alive && !player.poisoned,
    )
  );
}

export function sharedSaintWinsEvilOnExecution(
  player: SharedRolePlayer,
  cause: "demon" | "execution" | "slayer",
) {
  return (
    player.realRole === "saint" && cause === "execution" && !player.poisoned
  );
}

export function sharedEmpathCount({
  neighbors,
  random,
  registrations,
}: {
  neighbors: readonly [SharedRolePlayer, SharedRolePlayer];
  random: () => number;
  registrations?: Record<string, boolean>;
}) {
  return neighbors.filter((player) =>
    sharedRegistersAsEvil(player, random, registrations?.[player.id]),
  ).length;
}

export function sharedRavenkeeperRevealRole({
  actualRole,
  target,
  impaired,
  allRoleIds,
  recluseRoleIds,
  spyRoleIds,
  override,
  random,
}: {
  actualRole: string;
  target: SharedRolePlayer;
  impaired: boolean;
  allRoleIds: readonly string[];
  recluseRoleIds: readonly string[];
  spyRoleIds: readonly string[];
  override?: string;
  random: () => number;
}) {
  if (impaired)
    return override && allRoleIds.includes(override)
      ? override
      : allRoleIds[Math.floor(random() * allRoleIds.length)];
  if (target.realRole === "recluse" && !target.poisoned) {
    const chosen =
      override && recluseRoleIds.includes(override) ? override : undefined;
    return chosen || random() < 0.5
      ? (chosen ?? recluseRoleIds[Math.floor(random() * recluseRoleIds.length)])
      : actualRole;
  }
  if (target.realRole === "spy" && !target.poisoned) {
    const chosen =
      override && spyRoleIds.includes(override) ? override : undefined;
    return chosen || random() < 0.75
      ? (chosen ?? spyRoleIds[Math.floor(random() * spyRoleIds.length)])
      : actualRole;
  }
  return actualRole;
}

export function sharedApplyPoisonerPick<
  T extends SharedRolePlayer & { poisonedBy?: string },
>(players: T[], poisonerId: string, targetId: string, abilityWorks: boolean) {
  for (const player of players) {
    if (player.poisonedBy === poisonerId) {
      player.poisoned = false;
      delete player.poisonedBy;
    }
  }
  const target = players.find((player) => player.id === targetId);
  if (abilityWorks && target) {
    target.poisoned = true;
    target.poisonedBy = poisonerId;
  }
}

/** End a Poisoner's lingering poison when they lose the ability on death. */
export function sharedClearPoisonerPick<
  T extends SharedRolePlayer & { poisonedBy?: string },
>(players: T[], poisonerId: string, retainsAbility = false) {
  if (retainsAbility) return;
  for (const player of players) {
    if (player.poisonedBy === poisonerId) {
      player.poisoned = false;
      delete player.poisonedBy;
    }
  }
}

export function sharedPromoteToImp<
  T extends SharedRolePlayer & { role: string },
>(player: T) {
  player.realRole = "imp";
  player.role = "imp";
  player.team = "Demon";
}

/** Shared Soldier/Monk protection predicate; callers can supply gained abilities, such as Cannibal. */
export function sharedProtectedFromDemon(
  target: SharedRolePlayer,
  players: readonly SharedRolePlayer[],
  nightPicks: Record<string, string[]>,
  hasSoldierAbility: (player: SharedRolePlayer) => boolean = (player) =>
    player.realRole === "soldier",
  hasMonkAbility: (player: SharedRolePlayer) => boolean = (player) =>
    player.realRole === "monk",
) {
  return (
    (hasSoldierAbility(target) && !target.poisoned) ||
    players.some(
      (player) =>
        hasMonkAbility(player) &&
        player.alive &&
        !player.poisoned &&
        nightPicks[player.id]?.[0] === target.id,
    )
  );
}

/** Find legal good/evil registration choices for an Empath or Chef result. */
export function sharedEvilRegistrationChoices<T extends SharedRolePlayer>({
  players,
  ring,
  neighbors,
  kind,
  desiredCount,
}: {
  players: readonly T[];
  ring: readonly T[];
  neighbors: readonly [T, T];
  kind: "chef" | "empath";
  desiredCount: number;
}) {
  const ambiguous = players.filter(
    (player) => player.realRole === "recluse" || player.realRole === "spy",
  );
  for (let mask = 0; mask < 2 ** ambiguous.length; mask++) {
    const choices = new Map(
      ambiguous.map((player, index) => [
        player.id,
        Boolean(mask & (1 << index)),
      ]),
    );
    const isEvil = (player: T) =>
      choices.get(player.id) ??
      (player.team === "Minion" || player.team === "Demon");
    const count =
      kind === "empath"
        ? neighbors.filter(isEvil).length
        : ring.reduce(
            (total, player, index) =>
              total +
              Number(isEvil(player) && isEvil(ring[(index + 1) % ring.length])),
            0,
          );
    if (count === desiredCount) return Object.fromEntries(choices);
  }
  return undefined;
}
