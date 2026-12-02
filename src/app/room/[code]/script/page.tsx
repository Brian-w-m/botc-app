import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { logSupabaseError } from "@/lib/rooms/session";
import {
  badMoonRisingRoles,
  badMoonRisingSetupCounts,
} from "@/lib/games/bad-moon-rising";
import {
  BAD_MOON_RISING_RULESET_ID,
  getScriptOption,
} from "@/lib/games/script-options";
import ScriptGuide from "@/components/ScriptGuide";
import {
  troubleBrewingRoles,
  troubleBrewingSetupCounts,
} from "@/lib/games/trouble-brewing";

export default async function RoomScriptPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const gameHref = "/room/" + code + "/play";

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
  const rulesetId = result?.data?.ruleset_id;
  const isBmr = rulesetId === BAD_MOON_RISING_RULESET_ID;
  const scriptName = getScriptOption(rulesetId).name;

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href={gameHref} className="text-link">
              ← Game
            </Link>
          </div>
          <p className="eyebrow" style={{ marginTop: 20 }}>
            The script
          </p>
          <h1 className="page-title page-title--display">{scriptName}</h1>
        </div>
      </header>
      <div className="app-container">
        <ScriptGuide
          roles={isBmr ? badMoonRisingRoles : troubleBrewingRoles}
          counts={isBmr ? badMoonRisingSetupCounts : troubleBrewingSetupCounts}
          setupNote={
            isBmr
              ? "If the Godfather is in play, the setup has one more or one fewer Outsider."
              : "If the Baron is in play, two Outsiders replace two Townsfolk."
          }
          gameHref={gameHref}
          roomCode={code}
        />
      </div>
    </main>
  );
}
