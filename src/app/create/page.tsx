"use client";

import { useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { rememberPlayerSession } from "@/lib/rooms/client-session";

import {
  getScriptOption,
  scriptOptions,
  TROUBLE_BREWING_RULESET_ID,
} from "@/lib/games/script-options";

export default function CreateRoomPage() {
  const [name, setName] = useState("");
  const [rulesetId, setRulesetId] = useState<string>(
    TROUBLE_BREWING_RULESET_ID,
  );
  const script = getScriptOption(rulesetId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function createRoom(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hostName: name.trim(), rulesetId }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 429) {
          const seconds = Number(response.headers.get("Retry-After"));
          throw new Error(
            Number.isFinite(seconds) && seconds > 0
              ? `Too many new tables. Try again in ${Math.ceil(seconds / 60)} minute${seconds > 60 ? "s" : ""}, or continue a saved table from Home.`
              : "Too many new tables. Try again later, or continue a saved table from Home.",
          );
        }
        throw new Error(result.error ?? "Unable to create room.");
      }
      rememberPlayerSession(result.code, name.trim(), result.sessionToken);
      window.location.assign(`/room/${result.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <Link href="/" className="text-link">
            ← Home
          </Link>
          <h1 className="page-title page-title--display">Start a table</h1>
          <p className="page-subtitle">
            Choose a script for your group. Nightfall runs the Storyteller flow
            while you play.
          </p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        <section className="panel">
          <p className="section-subtitle" style={{ marginBottom: 18 }}>
            Share the room code or invite link so players can join from their
            phones.
          </p>
          <form onSubmit={createRoom}>
            <div className="field-group">
              <label htmlFor="script" className="field-label">
                Script
              </label>
              <select
                id="script"
                className="field"
                value={rulesetId}
                onChange={(event) => setRulesetId(event.target.value)}
                disabled={busy}
              >
                {Object.entries(scriptOptions).map(([id, option]) => (
                  <option key={id} value={id}>
                    {option.name}
                  </option>
                ))}
              </select>
              <p className="field-help">
                {script.minPlayers}–{script.maxPlayers} players
              </p>
            </div>
            <div className="field-group">
              <label htmlFor="hostName" className="field-label">
                Your display name
              </label>
              <input
                id="hostName"
                className="field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                minLength={2}
                required
                placeholder="e.g. Alex"
                autoComplete="nickname"
                enterKeyHint="done"
              />
            </div>
            <p className="field-help">
              You will have a player seat and a private role.
            </p>
            {error && (
              <p role="alert" className="alert" style={{ marginTop: 16 }}>
                {error}
              </p>
            )}
            <button
              disabled={busy || name.trim().length < 2}
              className="btn btn--full"
              style={{ marginTop: 24 }}
            >
              {busy && <LoaderCircle className="animate-spin" size={18} />}{" "}
              Create room
            </button>
          </form>
        </section>
        <p className="muted small" style={{ marginTop: 16 }}>
          Already have a table on this device?{" "}
          <Link href="/" className="text-link">
            Choose a saved seat
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
