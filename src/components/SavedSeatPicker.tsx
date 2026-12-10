"use client";

import { useEffect, useState } from "react";
import {
  forgetSavedPlayerSession,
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
  const [checking, setChecking] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const candidates = listSavedPlayerSessions(code);
    setSaved([]);
    setError("");
    if (!candidates.length) {
      setChecking(false);
      return () => controller.abort();
    }

    setChecking(true);
    void Promise.allSettled(
      candidates.map(async (seat) => {
        const token = getNamedPlayerSession(seat.code, seat.displayName);
        if (!token) {
          forgetSavedPlayerSession(seat.code, seat.displayName);
          return null;
        }
        const result = await inspectSavedPlayerSession(
          seat.code,
          seat.displayName,
          token,
          controller.signal,
        );
        if (!result.valid) {
          forgetSavedPlayerSession(seat.code, seat.displayName);
          return null;
        }
        return seat;
      }),
    ).then((results) => {
      if (!active) return;
      setSaved(
        results.flatMap((result) =>
          result.status === "fulfilled" && result.value ? [result.value] : [],
        ),
      );
      if (results.some((result) => result.status === "rejected"))
        setError(
          "Some saved seats could not be checked, so they are hidden. Try again when connected.",
        );
      setChecking(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [code, retryCount]);

  if (saved.length === 0 && !checking && !error) return null;

  async function chooseSeat(seat: SavedPlayerSession) {
    const key = `${seat.code}:${seat.displayName}`;
    const token = getNamedPlayerSession(seat.code, seat.displayName);
    if (!token) {
      forgetSavedPlayerSession(seat.code, seat.displayName);
      setSaved((current) =>
        current.filter(
          (item) =>
            item.code !== seat.code || item.displayName !== seat.displayName,
        ),
      );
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
        forgetSavedPlayerSession(seat.code, seat.displayName);
        setSaved((current) =>
          current.filter(
            (item) =>
              item.code !== seat.code || item.displayName !== seat.displayName,
          ),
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
      {checking && saved.length === 0 && (
        <p className="muted" role="status" style={{ marginTop: 12 }}>
          Checking saved seats…
        </p>
      )}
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
        <div style={{ marginTop: 12 }}>
          <p role="alert" className="alert">
            {error}
          </p>
          <button
            type="button"
            className="btn btn--secondary btn--small"
            style={{ marginTop: 10 }}
            disabled={checking}
            onClick={() => setRetryCount((count) => count + 1)}
          >
            {checking ? "Checking…" : "Retry check"}
          </button>
        </div>
      )}
    </section>
  );
}
