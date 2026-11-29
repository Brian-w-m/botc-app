import Link from "next/link";
import ScriptGuide from "@/components/ScriptGuide";
import {
  troubleBrewingRoles,
  troubleBrewingSetupCounts,
} from "@/lib/games/trouble-brewing";

export default async function TroubleBrewingScriptPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const gameHref = "/room/" + code + "/play";

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href={gameHref} className="text-link">← Game</Link>
            <span className="status">Public reference</span>
          </div>
          <p className="eyebrow" style={{ marginTop: 20 }}>The script</p>
          <h1 className="page-title page-title--pixel">Trouble Brewing</h1>
          <p className="page-subtitle">
            Browse all 22 character summaries and base setup counts. This public guide does not show which characters are in your game.
          </p>
        </div>
      </header>
      <div className="app-container">
        <ScriptGuide roles={troubleBrewingRoles} counts={troubleBrewingSetupCounts} gameHref={gameHref} roomCode={code} />
      </div>
    </main>
  );
}
