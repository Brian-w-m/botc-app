"use client";

import { useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { rememberPlayerSession } from "@/lib/rooms/client-session";

export default function CreateRoomPage() {
  const [name, setName] = useState("");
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
        body: JSON.stringify({ hostName: name }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to create room.");
      rememberPlayerSession(result.code, name, result.sessionToken);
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
          <Link href="/" className="text-link">← Home</Link>
          <p className="eyebrow" style={{ marginTop: 20 }}>Trouble Brewing</p>
          <h1 className="page-title">Start a new table</h1>
          <p className="page-subtitle">Choose a name, then share your room code. You will play alongside your group while Nightfall runs the game.</p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        <section className="panel">
          <span className="ribbon">Room host</span>
          <form onSubmit={createRoom}>
            <div className="field-group">
              <label htmlFor="hostName" className="field-label">Your display name</label>
              <input id="hostName" className="field" value={name}
                onChange={(e) => setName(e.target.value)} maxLength={24}
                minLength={2} required placeholder="e.g. Alex" autoComplete="nickname" />
            </div>
            <p className="field-help">You will have a player seat and a private role.</p>
            {error && <p role="alert" className="alert" style={{ marginTop: 16 }}>{error}</p>}
            <button disabled={busy || name.trim().length < 2} className="btn btn--full" style={{ marginTop: 24 }}>
              {busy && <LoaderCircle className="animate-spin" size={18} />} Create room
            </button>
          </form>
        </section>
        <p className="muted small" style={{ marginTop: 16 }}>You can resume your seat from this browser if you close the window.</p>
      </div>
    </main>
  );
}
