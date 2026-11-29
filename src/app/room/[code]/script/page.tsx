import Link from "next/link";
import RoleSprite from "@/components/RoleSprite";
import ScriptSetup from "@/components/ScriptSetup";
import {
  troubleBrewingRoles,
  troubleBrewingSetupCounts,
} from "@/lib/games/trouble-brewing";

const teams = ["Townsfolk", "Outsider", "Minion", "Demon"] as const;
const teamClass = {
  Townsfolk: "townsfolk",
  Outsider: "outsider",
  Minion: "minion",
  Demon: "demon",
} as const;

export default async function TroubleBrewingScriptPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href={"/room/" + code + "/play"} className="text-link">← Game</Link>
            <span className="status">Public reference</span>
          </div>
          <p className="eyebrow" style={{ marginTop: 20 }}>The script</p>
          <h1 className="page-title">Trouble Brewing</h1>
          <p className="page-subtitle">All 22 characters, their abilities, and the usual setup for each player count. This reference reveals no one’s role.</p>
        </div>
      </header>
      <div className="app-container">
        <ScriptSetup counts={troubleBrewingSetupCounts} />
        <section aria-labelledby="characters-heading" style={{ marginTop: 32 }}>
          <span className="ribbon">Characters</span>
          <h2 className="section-title" id="characters-heading">Meet the village</h2>
          <div className="stack" style={{ marginTop: 20 }}>
            {teams.map((team) => {
              const roles = troubleBrewingRoles.filter((role) => role.team === team);
              return (
                <section key={team} aria-labelledby={"team-" + team.toLowerCase()}>
                  <h3 id={"team-" + team.toLowerCase()} className={"team-ribbon team-ribbon--" + teamClass[team]}>
                    {team === "Outsider" ? "Outsiders" : team === "Minion" ? "Minions" : team} · {roles.length}
                  </h3>
                  <ul className="screen-grid screen-grid--two role-grid">
                    {roles.map((role) => (
                      <li key={role.id} className="panel" style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                        <span className="icon-frame"><RoleSprite roleName={role.name} size={44} /></span>
                        <div style={{ minWidth: 0 }}>
                          <h4 style={{ fontSize: 22, lineHeight: 1.4, margin: 0 }}>{role.name}</h4>
                          <p style={{ margin: "8px 0 0" }}>{role.ability}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>
        <footer className="site-footer">Nightfall is an unofficial fan project. Trouble Brewing belongs to its creators.</footer>
      </div>
    </main>
  );
}
