import Link from "next/link";

export default function Home() {
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <div className="header-top">
            <Link href="/" className="brand">Nightfall</Link>
            <span className="status">Tabletop companion</span>
          </div>
          <div style={{ marginTop: 38 }}>
            <p className="eyebrow">Trouble Brewing · in person</p>
            <h1 className="page-title">Gather round.<br />The night is falling.</h1>
            <p className="page-subtitle">
              A private phone companion for a game played face to face.
              Your table stays together while Nightfall handles roles, nights,
              nominations and votes.
            </p>
          </div>
        </div>
      </header>

      <div className="app-container app-container--narrow">
        <div className="stack">
          <Link href="/create" className="btn btn--full">Create a room</Link>
          <Link href="/join" className="btn btn--secondary btn--full">Join a room</Link>
        </div>
        <section className="panel" style={{ marginTop: 28 }}>
          <span className="ribbon">Your table</span>
          <h2 className="section-title">One room. Many secrets.</h2>
          <p className="section-subtitle">
            Create a room, share its six-character code, and invite players
            to join from their own phones.
          </p>
          <div className="divider" />
          <div className="row"><span>Script</span><strong>Trouble Brewing</strong></div>
          <div className="row" style={{ marginTop: 8 }}><span>Players</span><strong>5–15</strong></div>
          <div className="row" style={{ marginTop: 8 }}><span>Storyteller</span><strong>Run by the app</strong></div>
        </section>
        <section className="panel" style={{ marginTop: 28 }}>
          <h2 className="section-title">How it works</h2>
          <ol className="notice-list" style={{ marginTop: 14 }}>
            <li>Gather your group and share the room code.</li>
            <li>Each player reveals their private role on their own device.</li>
            <li>Follow the app’s night prompts, then talk and vote together by day.</li>
          </ol>
        </section>
        <footer className="site-footer">
          Nightfall · Unofficial fan project. Not affiliated with The Pandemonium Institute.
        </footer>
      </div>
    </main>
  );
}
