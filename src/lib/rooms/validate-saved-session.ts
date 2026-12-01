export async function inspectSavedPlayerSession(
  code: string,
  displayName: string,
  token: string,
  signal?: AbortSignal,
): Promise<{ valid: boolean; gameInProgress: boolean }> {
  const response = await fetch(`/api/rooms/${code.toUpperCase()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal,
  });
  if (response.status === 401 || response.status === 404)
    return { valid: false, gameInProgress: false };
  if (!response.ok)
    throw new Error("Could not check your saved seat. Try again.");

  const room = (await response.json()) as {
    currentPlayerId?: string;
    players?: Array<{ id: string; display_name: string }>;
    game?: { phase: string } | null;
  };
  const valid =
    room.players?.some(
      (player) =>
        player.id === room.currentPlayerId &&
        player.display_name.toLocaleLowerCase() ===
          displayName.trim().toLocaleLowerCase(),
    ) ?? false;
  return {
    valid,
    gameInProgress:
      valid && Boolean(room.game && room.game.phase !== "finished"),
  };
}

export async function validateSavedPlayerSession(
  code: string,
  displayName: string,
  token: string,
  signal?: AbortSignal,
): Promise<boolean> {
  return (await inspectSavedPlayerSession(code, displayName, token, signal))
    .valid;
}
