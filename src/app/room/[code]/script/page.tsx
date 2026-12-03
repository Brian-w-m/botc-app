import Link from "next/link";
import ScriptGuide from "@/components/ScriptGuide";
import {
  troubleBrewingRoles,
  troubleBrewingSetupCounts,
} from "@/lib/games/trouble-brewing";
import {
  madnessBrewingRoles,
  madnessBrewingSetupCounts,
} from "@/lib/games/madness-brewing";

export default async function TroubleBrewingScriptPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ ruleset?: string }>;
}) {
  const { code: rawCode } = await params;
  const { ruleset } = await searchParams;
  const code = rawCode.toUpperCase();
  const isMadness = ruleset === "madness-brewing";
  const roles = isMadness ? madnessBrewingRoles : troubleBrewingRoles;
  const counts = isMadness
    ? madnessBrewingSetupCounts
    : troubleBrewingSetupCounts;
  const scriptName = isMadness ? "Madness Brewing" : "Trouble Brewing";
  const gameHref = "/room/" + code + "/play";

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
          roles={roles}
          counts={counts}
          gameHref={gameHref}
          roomCode={code}
          hasRedHerring={!isMadness}
          setupNote={
            isMadness
              ? "Character abilities can modify these base counts. The Baron adds two Outsiders, the Fang Gu adds one, and the Vigormortis removes one."
              : undefined
          }
        />
      </div>
    </main>
  );
}
