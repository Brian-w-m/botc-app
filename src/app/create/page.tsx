"use client";

import { useState } from "react";
import {
  PageShell,
  PageHeader,
  PageContent,
  PageTitle,
  BackLink,
} from "@/components/layout/PageLayout";
import { TextField } from "@/components/ui/FormField";
import { Feedback } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { rememberPlayerSession } from "@/lib/rooms/client-session";
import flow from "@/components/layout/Flow.module.css";
import styles from "./Create.module.css";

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
        body: JSON.stringify({ hostName: name.trim() }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 429) {
          const seconds = Number(response.headers.get("Retry-After"));
          throw new Error(
            Number.isFinite(seconds) && seconds > 0
              ? `Too many new tables. Try again in ${Math.ceil(seconds / 60)} minute${seconds > 60 ? "s" : ""}, or return to your table from Home.`
              : "Too many new tables. Try again later, or return to your table from Home.",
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
    <PageShell>
      <PageHeader>
        <BackLink href="/">← Home</BackLink>
        <PageTitle>Start a table</PageTitle>
      </PageHeader>
      <PageContent narrow>
        <section className={flow.section}>
          <form onSubmit={createRoom}>
            <TextField
              label="Your display name"
              id="hostName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              minLength={2}
              required
              placeholder="e.g. Alex"
              autoComplete="nickname"
              enterKeyHint="done"
            />
            {error && (
              <Feedback role="alert" className={styles.error}>
                {error}
              </Feedback>
            )}
            <Button
              disabled={busy || name.trim().length < 2}
              fullWidth
              className={styles.submit}
            >
              {busy && <Spinner />} Create room
            </Button>
          </form>
        </section>
      </PageContent>
    </PageShell>
  );
}
