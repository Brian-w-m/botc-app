import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let admin: SupabaseClient | null | undefined;

export function createAdminClient(): SupabaseClient | null {
  if (admin !== undefined) return admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return (admin = null);
  admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global:
      process.env.DEBUG_DB_TIMING === "1" ? { fetch: timedFetch } : undefined,
  });
  return admin;
}

/** Logs each Supabase HTTP call with its duration. Enable with DEBUG_DB_TIMING=1. */
const timedFetch: typeof fetch = async (input, init) => {
  const started = performance.now();
  const target = new URL(
    typeof input === "string" || input instanceof URL ? input : input.url,
  );
  const response = await fetch(input, init);
  const ms = Math.round(performance.now() - started);
  console.log(
    `[db] ${(init?.method ?? "GET").padEnd(5)} ${target.pathname.replace(/^\/rest\/v1/, "")} ${response.status} ${ms}ms`,
  );
  return response;
};
