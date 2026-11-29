import Link from "next/link";
import JoinRoomForm from "@/components/JoinRoomForm";

export default function JoinPage() {
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <Link href="/" className="text-link">← Home</Link>
          <p className="eyebrow" style={{ marginTop: 20 }}>Trouble Brewing</p>
          <h1 className="page-title page-title--pixel">Take your seat</h1>
          <p className="page-subtitle">Enter the code shared by your room host and choose the name your group will see.</p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        <section className="panel">
          <span className="ribbon">Join game</span>
          <JoinRoomForm />
        </section>
        <p className="muted small" style={{ marginTop: 16 }}>Nightfall is an unofficial fan project.</p>
      </div>
    </main>
  );
}
