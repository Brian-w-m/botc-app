"use client";

import { useEffect, useState } from "react";
import { classNames } from "@/components/ui/classNames";
import { Button } from "@/components/ui/Button";
import { Feedback } from "@/components/ui/Feedback";
import {
  forgetSavedPlayerSession,
  getNamedPlayerSession,
  listSavedPlayerSessions,
  selectPlayerSession,
  type SavedPlayerSession,
} from "@/lib/rooms/client-session";
import { inspectSavedPlayerSession } from "@/lib/rooms/validate-saved-session";
import surface from "@/components/ui/Surface.module.css";
import text from "@/components/ui/Typography.module.css";
import list from "@/components/ui/List.module.css";
import flow from "@/components/layout/Flow.module.css";
import styles from "./SavedSeatPicker.module.css";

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
          "Some of your tables could not be checked, so they are hidden. Try again when connected.",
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
      className={embedded ? undefined : surface.panel}
      aria-label="Your tables on this device"
    >
      <h3 className={text.heading}>Return to your table</h3>
      {checking && saved.length === 0 && (
        <p
          className={classNames(text.muted, styles["section-gap"])}
          role="status"
        >
          Checking your tables…
        </p>
      )}
      <ul className={classNames(list.list, styles["section-gap"])}>
        {saved.map((seat) => (
          <li
            key={`${seat.code}:${seat.displayName}`}
            className={classNames(list.row, flow.wrap)}
          >
            <div className={list.main}>
              <span className={list.name}>{seat.displayName}</span>
              <span className={text.muted}>Room {seat.code}</span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="small"
              disabled={Boolean(busy)}
              onClick={() => void chooseSeat(seat)}
            >
              {busy === `${seat.code}:${seat.displayName}`
                ? "Checking…"
                : "Continue"}
            </Button>
          </li>
        ))}
      </ul>
      {error && (
        <div className={styles["section-gap"]}>
          <Feedback role="alert">{error}</Feedback>
          <Button
            type="button"
            variant="secondary"
            size="small"
            className={styles["section-gap"]}
            disabled={checking}
            onClick={() => setRetryCount((count) => count + 1)}
          >
            {checking ? "Checking…" : "Retry check"}
          </Button>
        </div>
      )}
    </section>
  );
}
