"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import {
  forgetSavedPlayerSession,
  getNamedPlayerSession,
  rememberPlayerSession,
  selectPlayerSession,
} from "@/lib/rooms/client-session";
import {
  inspectSavedPlayerSession,
  validateSavedPlayerSession,
} from "@/lib/rooms/validate-saved-session";

type RoomPreview = {
  script: string;
  hostName: string;
  playerCount: number;
  status: "gathering" | "in_progress" | "finished";
};

type JoinRoomFormProps = {
  initialCode?: string;
  onJoined?: (code: string, gameInProgress?: boolean) => void;
  showSavedSeats?: boolean;
};

export default function JoinRoomForm({
  initialCode = "",
  onJoined,
  showSavedSeats = true,
}: JoinRoomFormProps) {
  const lockedCode = /^[A-HJ-NP-Z2-9]{6}$/i.test(initialCode);
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [previewState, setPreviewState] = useState<
    "idle" | "checking" | "missing" | "unavailable"
  >("idle");
  const [previewRefresh, setPreviewRefresh] = useState(0);
  const [savedSeatState, setSavedSeatState] = useState<
    "none" | "checking" | "ready" | "invalid" | "unavailable"
  >("none");

  useEffect(() => {
    if (lockedCode) setCode(initialCode.toUpperCase());
  }, [initialCode, lockedCode]);

  useEffect(() => {
    if (code.length !== 6) {
      setPreview(null);
      setPreviewState("idle");
      return;
    }
    const controller = new AbortController();
    setPreviewState("checking");
    const timer = window.setTimeout(
      async () => {
        try {
          const response = await fetch(`/api/rooms/${code}/preview`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (response.status === 404) {
            setPreview(null);
            setPreviewState("missing");
            return;
          }
          if (!response.ok) throw new Error("Preview unavailable");
          setPreview((await response.json()) as RoomPreview);
          setPreviewState("idle");
        } catch {
          if (!controller.signal.aborted) {
            setPreview(null);
            setPreviewState("unavailable");
          }
        }
      },
      lockedCode ? 0 : 250,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [code, lockedCode, previewRefresh]);

  useEffect(() => {
    // Refresh on return rather than polling: previews are rate limited.
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible")
        setPreviewRefresh((count) => count + 1);
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () =>
      document.removeEventListener("visibilitychange", refreshWhenVisible);
  }, []);

  useEffect(() => {
    const token =
      code.length === 6 && name.trim().length >= 2
        ? getNamedPlayerSession(code, name)
        : null;
    if (!token) {
      setSavedSeatState("none");
      return;
    }
    const controller = new AbortController();
    setSavedSeatState("checking");
    void validateSavedPlayerSession(code, name, token, controller.signal)
      .then((valid) => {
        if (!controller.signal.aborted)
          setSavedSeatState(valid ? "ready" : "invalid");
      })
      .catch(() => {
        if (!controller.signal.aborted) setSavedSeatState("unavailable");
      });
    return () => controller.abort();
  }, [code, name]);

  async function joinRoom(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setCodeError("");
    setNameError("");
    setFormError("");
    const normalizedCode = code.trim().toUpperCase();
    try {
      const savedToken = getNamedPlayerSession(normalizedCode, name);
      if (savedToken) {
        const result = await inspectSavedPlayerSession(
          normalizedCode,
          name,
          savedToken,
        );
        if (result.valid) {
          selectPlayerSession(normalizedCode, name);
          if (onJoined) onJoined(normalizedCode, result.gameInProgress);
          else
            window.location.assign(
              `/room/${normalizedCode}${result.gameInProgress ? "/play" : ""}`,
            );
          return;
        }
        forgetSavedPlayerSession(normalizedCode, name);
        setSavedSeatState("none");
      }

      const response = await fetch(`/api/rooms/${normalizedCode}/players`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name.trim() }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        sessionToken?: string;
      };
      if (!response.ok) {
        const message = result.error ?? "Could not join this table. Try again.";
        if (response.status === 400 || response.status === 404) {
          if (message.toLowerCase().includes("display name"))
            setNameError(message);
          else setCodeError(message);
        } else if (
          response.status === 409 &&
          message.toLowerCase().includes("display name")
        ) {
          setNameError(
            `${message} If this is your seat, continue on the original device.`,
          );
        } else if (response.status === 429) {
          const seconds = Number(response.headers.get("Retry-After"));
          setFormError(
            Number.isFinite(seconds) && seconds > 0
              ? `Too many attempts. Try again in ${Math.ceil(seconds / 60)} minute${seconds > 60 ? "s" : ""}.`
              : message,
          );
        } else {
          setFormError(message);
          if (response.status === 409) setPreviewRefresh((count) => count + 1);
        }
        return;
      }
      if (!result.sessionToken)
        throw new Error("Could not save your seat. Try again.");

      rememberPlayerSession(normalizedCode, name, result.sessionToken);
      if (onJoined) onJoined(normalizedCode);
      else window.location.assign(`/room/${normalizedCode}`);
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : "Could not join this table. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const previewLabel =
    preview?.status === "in_progress"
      ? "Game in progress · new players cannot join"
      : preview?.status === "finished"
        ? "Between games · join the next round"
        : "Open to join";
  const newSeatBlocked =
    preview?.status === "in_progress" && savedSeatState !== "ready";

  return (
    <form onSubmit={joinRoom}>
      {!lockedCode ? (
        <div className="field-group">
          <label className="field-label" htmlFor="roomCode">
            Room code
          </label>
          <input
            id="roomCode"
            value={code}
            onChange={(event) => {
              setCode(
                event.target.value
                  .toUpperCase()
                  .replace(/[^A-HJ-NP-Z2-9]/g, "")
                  .slice(0, 6),
              );
              setCodeError("");
              setFormError("");
            }}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="next"
            maxLength={6}
            minLength={6}
            required
            aria-invalid={Boolean(codeError || previewState === "missing")}
            aria-describedby={
              codeError || previewState === "missing"
                ? "roomCodeError"
                : undefined
            }
            placeholder="e.g. 7KQ2MP"
            className="field code-text"
            style={{ letterSpacing: ".18em" }}
          />
          {(codeError || previewState === "missing") && (
            <p
              id="roomCodeError"
              role="alert"
              className="field-help"
              style={{ color: "var(--alert-text)" }}
            >
              {codeError || "No table has that code. Check it with your group."}
            </p>
          )}
        </div>
      ) : (
        <p className="field-help">Room {code}</p>
      )}

      {code.length === 6 && previewState !== "missing" && (
        <div
          className="panel"
          style={{ marginTop: 16, padding: 12 }}
          role="status"
        >
          {preview ? (
            <>
              <p className="eyebrow">{preview.script}</p>
              <p style={{ margin: "4px 0 0" }}>
                Hosted by {preview.hostName} · {preview.playerCount} at the
                table
              </p>
              <p className="muted small" style={{ margin: "4px 0 0" }}>
                {previewLabel}
              </p>
            </>
          ) : previewState === "checking" ? (
            "Checking the table…"
          ) : previewState === "unavailable" ? (
            "Table details are unavailable. You can still try joining."
          ) : null}
        </div>
      )}

      {showSavedSeats && code.length === 6 && (
        <div style={{ marginTop: 16 }}>
          <SavedSeatPicker code={code} embedded onSelected={onJoined} />
        </div>
      )}

      <div className="field-group" style={{ marginTop: 16 }}>
        <label className="field-label" htmlFor="displayName">
          Your display name
        </label>
        <input
          id="displayName"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setNameError("");
            setFormError("");
          }}
          maxLength={24}
          minLength={2}
          required
          placeholder="e.g. Alex"
          className="field"
          autoComplete="nickname"
          enterKeyHint="done"
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? "displayNameError" : undefined}
        />
        {nameError && (
          <p
            id="displayNameError"
            role="alert"
            className="field-help"
            style={{ color: "var(--alert-text)" }}
          >
            {nameError}
          </p>
        )}
      </div>
      {savedSeatState === "ready" && (
        <p className="success" style={{ marginTop: 16 }}>
          You’ve already joined as {name.trim()}.
        </p>
      )}
      {savedSeatState === "checking" && (
        <p role="status" className="field-help">
          Checking if you’ve already joined…
        </p>
      )}
      {savedSeatState === "invalid" && !nameError && (
        <p className="alert" style={{ marginTop: 16 }}>
          Your old seat no longer works. Ask your group before joining again.
        </p>
      )}
      {savedSeatState === "unavailable" && (
        <p className="field-help">
          Could not check if you’ve already joined. Try again when connected.
        </p>
      )}
      {formError && (
        <p role="alert" className="alert" style={{ marginTop: 16 }}>
          {formError}
        </p>
      )}
      <button
        disabled={
          busy ||
          code.length !== 6 ||
          name.trim().length < 2 ||
          savedSeatState === "checking" ||
          newSeatBlocked
        }
        className="btn btn--full"
        style={{ marginTop: 24 }}
      >
        {busy && <LoaderCircle className="animate-spin" size={18} />}
        {savedSeatState === "ready" ? "Rejoin" : "Join game"}
      </button>
    </form>
  );
}
