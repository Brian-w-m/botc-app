import Link from "next/link";
import ScriptMenu from "@/components/ScriptMenu";
import SavedSeatPicker from "@/components/SavedSeatPicker";

export default function Home() {
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href="/" className="brand">
              Nightfall
            </Link>
            <ScriptMenu />
          </div>
          <div style={{ marginTop: 28 }}>
            <p className="eyebrow">In-person social deduction</p>
            <h1 className="page-title page-title--display">Gather round</h1>
            <p className="page-subtitle">
              Play face to face while Nightfall runs the Storyteller flow on
              each player’s phone. Keep your role private, discuss together, and
              vote at the table.
            </p>
          </div>
        </div>
      </header>

      <div className="app-container app-container--narrow">
        <div className="stack">
          <Link href="/join" className="btn btn--full">
            Join a game
          </Link>
          <Link href="/create" className="btn btn--secondary btn--full">
            Start a new table
          </Link>
        </div>
        <div style={{ marginTop: 16 }}>
          <SavedSeatPicker />
        </div>
        <section className="panel" style={{ marginTop: 16 }}>
          <span className="ribbon">At a glance</span>
          <h2 className="section-title">One table, many secrets</h2>
          <p className="section-subtitle">
            Your group shares a six-character room code or an invite link. Each
            person joins on their own phone and sees only their seat.
          </p>
          <div className="divider" />
          <div className="row">
            <span>Scripts</span>
            <strong>Trouble Brewing and Bad Moon Rising</strong>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <span>Players</span>
            <strong>5–15</strong>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <span>Storyteller</span>
            <strong>Automated</strong>
          </div>
        </section>
        <section className="panel" style={{ marginTop: 28 }}>
          <h2 className="section-title">How it works</h2>
          <ol className="notice-list" style={{ marginTop: 14 }}>
            <li>One player starts a table and shares its invite.</li>
            <li>
              Everyone joins from their own phone and privately checks their
              role.
            </li>
            <li>
              Nightfall guides the game; your group talks and votes in person.
            </li>
          </ol>
        </section>
      </div>
    </main>
  );
}
