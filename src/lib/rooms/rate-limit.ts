import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logSupabaseError } from "@/lib/rooms/session";

/** Hashed per-client bucket key; pass to consume_rate_limit or an RPC that wraps it. */
export function rateLimitBucketKey(request: Request, scope: string) {
  // Vercel supplies this proxy-controlled header. Unknown local IPs share one bucket.
  const clientAddress =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  return createHash("sha256")
    .update(`${scope}\0${clientAddress}`)
    .digest("hex");
}

export async function consumeRateLimit(
  request: Request,
  supabase: SupabaseClient,
  scope: string,
  limit: number,
  windowSeconds: number,
) {
  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_bucket_key: rateLimitBucketKey(request, scope),
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    logSupabaseError("Rate limit check failed", error);
    return { allowed: false, unavailable: true, retryAfterSeconds: 0 };
  }
  const result = Array.isArray(data) ? data[0] : null;
  return {
    allowed: result?.allowed === true,
    unavailable: false,
    retryAfterSeconds: Number(result?.retry_after_seconds ?? 0),
  };
}
