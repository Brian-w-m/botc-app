const tabSessionKey = (code: string) =>
  `nightfall:session:${code.toUpperCase()}`;
const latestSessionKey = (code: string) =>
  `nightfall:reconnect:${code.toUpperCase()}`;
const namedSessionKey = (code: string, displayName: string) =>
  `nightfall:reconnect:${code.toUpperCase()}:${encodeURIComponent(displayName.trim().toLowerCase())}`;
const seatLabelKey = (code: string, displayName: string) =>
  `nightfall:seat:${code.toUpperCase()}:${encodeURIComponent(displayName.trim().toLowerCase())}`;

export type SavedPlayerSession = {
  code: string;
  displayName: string;
};

export function rememberPlayerSession(
  code: string,
  displayName: string,
  token: string,
) {
  const normalizedCode = code.toUpperCase();
  window.sessionStorage.setItem(tabSessionKey(normalizedCode), token);
  try {
    window.localStorage.setItem(
      namedSessionKey(normalizedCode, displayName),
      token,
    );
    window.localStorage.setItem(
      seatLabelKey(normalizedCode, displayName),
      displayName.trim(),
    );
    // Older versions stored an unlabelled latest seat. It must not be used for
    // automatic recovery on a device shared by multiple players.
    window.localStorage.removeItem(latestSessionKey(normalizedCode));
  } catch {
    // Persistent saved-seat recovery is optional. The current tab can still
    // use its sessionStorage token and continue to the room.
  }
}

/** Only the seat explicitly selected in this tab may open a private view. */
export function getPlayerSession(code: string) {
  return window.sessionStorage.getItem(tabSessionKey(code)) ?? "";
}

export function getNamedPlayerSession(code: string, displayName: string) {
  return window.localStorage.getItem(namedSessionKey(code, displayName));
}

export function listSavedPlayerSessions(code?: string): SavedPlayerSession[] {
  const normalizedCode = code?.toUpperCase();
  const saved: SavedPlayerSession[] = [];
  for (let index = 0; index < window.localStorage.length; index++) {
    const key = window.localStorage.key(index);
    const match = key?.match(/^nightfall:reconnect:([A-HJ-NP-Z2-9]{6}):(.+)$/);
    if (!key || !match || (normalizedCode && match[1] !== normalizedCode))
      continue;
    if (!window.localStorage.getItem(key)) continue;
    try {
      saved.push({
        code: match[1],
        displayName:
          window.localStorage.getItem(
            seatLabelKey(match[1], decodeURIComponent(match[2])),
          ) ?? decodeURIComponent(match[2]),
      });
    } catch {
      // Ignore malformed keys left by old or unrelated browser data.
    }
  }
  return saved.sort(
    (a, b) =>
      a.code.localeCompare(b.code) ||
      a.displayName.localeCompare(b.displayName),
  );
}

/** Activate a named local seat only after the caller checks it with the server. */
export function selectPlayerSession(code: string, displayName: string) {
  const token = getNamedPlayerSession(code, displayName);
  if (!token) return "";
  window.sessionStorage.setItem(tabSessionKey(code), token);
  return token;
}

export function forgetSavedPlayerSession(code: string, displayName: string) {
  const normalizedCode = code.toUpperCase();
  const token = getNamedPlayerSession(normalizedCode, displayName);
  window.localStorage.removeItem(namedSessionKey(normalizedCode, displayName));
  window.localStorage.removeItem(seatLabelKey(normalizedCode, displayName));
  if (token && getPlayerSession(normalizedCode) === token) {
    window.sessionStorage.removeItem(tabSessionKey(normalizedCode));
  }
  if (
    token &&
    window.localStorage.getItem(latestSessionKey(normalizedCode)) === token
  ) {
    window.localStorage.removeItem(latestSessionKey(normalizedCode));
  }
}

export function forgetPlayerSession(code: string, displayName: string) {
  const normalizedCode = code.toUpperCase();
  forgetSavedPlayerSession(normalizedCode, displayName);
  window.sessionStorage.removeItem(tabSessionKey(normalizedCode));
}
