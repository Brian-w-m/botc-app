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
        </div>
      </header>
      <div className="app-container app-container--narrow">
        <section className="section">
          <JoinRoomForm />
        </section>
      </div>
    </main>
  );
}
