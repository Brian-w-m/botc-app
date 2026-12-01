"use client";

import { useEffect, useState } from "react";
import {
  getNamedPlayerSession,
  listSavedPlayerSessions,
  selectPlayerSession,
  type SavedPlayerSession,
} from "@/lib/rooms/client-session";
import { inspectSavedPlayerSession } from "@/lib/rooms/validate-saved-session";

type SavedSeatPickerProps = {
  code?: string;
  onSelected?: (code: string, gameInProgress: boolean) => void;
  embedded?: boolean;
};

export default function SavedSeatPicker({
  code,
  onSelected,
  embedded = false,
}: SavedSeatPickerProps) {
  const [saved, setSaved] = useState<SavedPlayerSession[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setSaved(listSavedPlayerSessions(code));
    setError("");
  }, [code]);

  if (saved.length === 0) return null;

  async function chooseSeat(seat: SavedPlayerSession) {
    const key = `${seat.code}:${seat.displayName}`;
    const token = getNamedPlayerSession(seat.code, seat.displayName);
    if (!token) {
      setSaved(listSavedPlayerSessions(code));
      return;
    }
    setBusy(key);
    setError("");
    try {
      const result = await inspectSavedPlayerSession(
        seat.code,
        seat.displayName,
        token,
      );
      if (!result.valid) {
        setError(
          `The saved seat for ${seat.displayName} no longer works. Ask your group before joining again.`,
        );
        return;
      }
      selectPlayerSession(seat.code, seat.displayName);
      if (onSelected) onSelected(seat.code, result.gameInProgress);
      else
        window.location.assign(
          `/room/${seat.code}${result.gameInProgress ? "/play" : ""}`,
        );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not check this seat. Try again.",
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <section
      className={embedded ? "" : "panel"}
      aria-label="Saved seats on this device"
    >
      {!embedded && <span className="ribbon">Return to your table</span>}
      <h3
        className="section-title"
        style={{ fontSize: 20, marginTop: embedded ? 0 : 14 }}
      >
        Continue a saved seat
      </h3>
      <p className="field-help">
        Choose your own seat on this device. Each player’s role is private.
      </p>
      <ul className="list" style={{ marginTop: 12 }}>
        {saved.map((seat) => (
          <li
            key={`${seat.code}:${seat.displayName}`}
            className="list-row row--wrap"
          >
            <div className="list-row__main">
              <span className="list-row__name">{seat.displayName}</span>
              <span className="muted">Room {seat.code}</span>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--small"
              disabled={Boolean(busy)}
              onClick={() => void chooseSeat(seat)}
            >
              {busy === `${seat.code}:${seat.displayName}`
                ? "Checking…"
                : "Continue"}
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
    </section>
  );
}
