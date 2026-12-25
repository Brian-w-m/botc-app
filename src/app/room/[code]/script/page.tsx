import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { logSupabaseError } from "@/lib/rooms/session";
import ScriptGuide from "@/components/script/ScriptGuide";
import { getScriptGuideData } from "@/lib/games/script-guide-data";

export default async function RoomScriptPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const fromLobby = (await searchParams).from === "lobby";
  const backHref = "/room/" + code + (fromLobby ? "" : "/play");

  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) notFound();
  const supabase = createAdminClient();
  const result = supabase
    ? await supabase
        .from("rooms")
        .select("ruleset_id")
        .eq("code", code)
        .maybeSingle()
    : null;
  if (result?.error) {
    logSupabaseError("Room script lookup failed", result.error);
    throw new Error("Could not load this room's script.");
  }
  if (result && !result.data) notFound();
  const { name, ...guide } = getScriptGuideData(result?.data?.ruleset_id);

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href={backHref} className="text-link">
              ← {fromLobby ? "Room" : "Game"}
            </Link>
          </div>
          <h1 className="page-title page-title--display">{name}</h1>
        </div>
      </header>
      <div className="app-container">
        <ScriptGuide
          {...guide}
          gameHref={fromLobby ? undefined : backHref}
          roomCode={code}
        />
      </div>
    </main>
  );
}
