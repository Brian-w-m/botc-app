"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import {
  getNamedPlayerSession,
  rememberPlayerSession,
} from "@/lib/rooms/client-session";

type JoinRoomFormProps = {
  initialCode?: string;
  onJoined?: (code: string) => void;
};

export default function JoinRoomForm({
  initialCode = "",
  onJoined,
}: JoinRoomFormProps) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reconnectAvailable, setReconnectAvailable] = useState(false);

  useEffect(() => {
    if (!code || name.trim().length < 2) {
      setReconnectAvailable(false);
      return;
    }
    setReconnectAvailable(Boolean(getNamedPlayerSession(code, name)));
  }, [code, name]);

  async function joinRoom(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const normalizedCode = code.trim().toUpperCase();
    try {
      const savedToken = getNamedPlayerSession(normalizedCode, name);
      if (savedToken) {
        rememberPlayerSession(normalizedCode, name, savedToken);
        if (onJoined) onJoined(normalizedCode);
        else window.location.assign(`/room/${normalizedCode}`);
        return;
      }

      const response = await fetch(`/api/rooms/${normalizedCode}/players`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to join room.");

      rememberPlayerSession(normalizedCode, name, result.sessionToken);
      if (onJoined) onJoined(normalizedCode);
      else window.location.assign(`/room/${normalizedCode}`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Something went wrong.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={joinRoom}>
      <div className="field-group">
        <label className="field-label" htmlFor="roomCode">Room code</label>
        <input
          id="roomCode"
          value={code}
          onChange={(event) =>
            setCode(
              event.target.value
                .toUpperCase()
                .replace(/[^A-HJ-NP-Z2-9]/g, "")
                .slice(0, 6),
            )
          }
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={6}
          minLength={6}
          required
          placeholder="e.g. 7KQ2MP"
          className="field code-text"
          style={{ letterSpacing: ".18em" }}
        />
      </div>
      <div className="field-group">
        <label className="field-label" htmlFor="displayName">Your display name</label>
        <input
          id="displayName"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={24}
          minLength={2}
          required
          placeholder="e.g. Alex"
          className="field"
          autoComplete="nickname"
        />
      </div>
      {reconnectAvailable && (
        <p className="success" style={{ marginTop: 16 }}>
          A saved seat for this name was found on this browser. You can resume
          it.
        </p>
      )}
      {error && (
        <p role="alert" className="alert" style={{ marginTop: 16 }}>
          {error}
        </p>
      )}
      <button
        disabled={busy || code.length !== 6 || name.trim().length < 2}
        className="btn btn--full"
        style={{ marginTop: 24 }}
      >
        {busy && <LoaderCircle className="animate-spin" size={18} />}
        {reconnectAvailable ? "Resume seat" : "Join room"}
      </button>
    </form>
  );
}
