import Link from "next/link";
import JoinRoomForm from "@/components/JoinRoomForm";

export default function JoinPage() {
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="header-inner">
          <Link href="/" className="text-link">
            ← Home
          </Link>
          <h1 className="page-title page-title--display">Take your seat</h1>
          <p className="page-subtitle">
            Enter the six-character code your group shared, then choose the name
            they will see at the table. Your role stays private on your device.
          </p>
        </div>
      </header>
      <div className="app-container app-container--narrow">
        <section className="panel">
          <JoinRoomForm />
        </section>
      </div>
    </main>
  );
}
